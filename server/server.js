require('dotenv').config();
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const multer = require('multer');
const { Rate, ProductType, Product, Enquiry } = require('./models');
const live = require('./live');

const app = express();
app.use(helmet({ contentSecurityPolicy: false }), cors(), express.json({ limit: '20kb' }));

const defaultProductTypes = [
  { value: 'ring', name: 'Ring' },
  { value: 'bangle', name: 'Bangles (pair)' },
  { value: 'neck', name: 'Necklace set' },
  { value: 'ear', name: 'Earrings' },
  { value: 'pend', name: 'Pendant' },
  { value: 'chain', name: 'Chain' },
];

const uploadDir = path.join(__dirname, 'uploads');
const imageTypes = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };
fs.mkdirSync(uploadDir, { recursive: true });

const imageUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, done) => done(null, uploadDir),
    filename: (_req, file, done) => done(null, crypto.randomBytes(16).toString('hex') + imageTypes[file.mimetype]),
  }),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, done) => {
    if (!imageTypes[file.mimetype]) {
      const error = new Error('Choose a JPG, PNG, or WebP image');
      error.status = 400;
      return done(error);
    }
    done(null, true);
  },
});

const wrap = (f) => (req, res, next) => f(req, res, next).catch(next);
const admin = (req, res, next) => {
  const a = Buffer.from(req.get('x-admin-key') || '');
  const b = Buffer.from(process.env.ADMIN_KEY || '');
  if (!b.length || a.length !== b.length || !crypto.timingSafeEqual(a, b))
    return res.status(401).json({ error: 'Wrong admin key' });
  next();
};

async function isValidImage(file) {
  const handle = await fs.promises.open(file.path, 'r');
  try {
    const bytes = Buffer.alloc(12);
    const { bytesRead } = await handle.read(bytes, 0, bytes.length, 0);
    if (file.mimetype === 'image/jpeg') return bytesRead >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    if (file.mimetype === 'image/png') return bytesRead >= 8 && bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    return bytesRead >= 12 && bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP';
  } finally {
    await handle.close();
  }
}

async function removeProductImage(imageUrl) {
  const prefix = '/uploads/';
  if (!imageUrl || !imageUrl.startsWith(prefix)) return;
  const filename = imageUrl.slice(prefix.length);
  if (!/^[a-f0-9]{32}\.(jpg|png|webp)$/.test(filename)) return;
  try {
    await fs.promises.unlink(path.join(uploadDir, filename));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
}

async function effectiveRate() {
  const m = await Rate.findOne();
  const hours = Number(process.env.MANUAL_HOURS) || 12;
  if (m && Date.now() - m.updatedAt.getTime() < hours * 3600 * 1000)
    return { k24PerTola: m.k24PerTola, updatedAt: m.updatedAt, source: 'shop' };
  const a = live.marketRate();
  if (a) return { ...a, source: 'market' };
  if (m) return { k24PerTola: m.k24PerTola, updatedAt: m.updatedAt, source: 'shop', stale: true };
  return { k24PerTola: 0, updatedAt: null, source: 'none' };
}

// A recent shop-entered rate takes priority over the market quote.
app.get('/api/rate', wrap(async (req, res) =>
  res.json(await effectiveRate())));
app.put('/api/rate', admin, wrap(async (req, res) => {
  const v = Number(req.body.k24PerTola);
  if (!(v > 0)) return res.status(400).json({ error: 'Enter a rate above zero' });
  await Rate.findOneAndUpdate({}, { k24PerTola: v, updatedAt: new Date() }, { upsert: true });
  res.json(await effectiveRate());
}));
app.delete('/api/rate', admin, wrap(async (req, res) => {
  await Rate.deleteMany({});
  res.json(await effectiveRate());
}));

// Product types
app.get('/api/product-types', admin, wrap(async (req, res) => {
  const [disabledDefaults, customTypes] = await Promise.all([
    ProductType.find({ isDefault: true, active: false }).select('value'),
    ProductType.find({ isDefault: { $ne: true }, active: { $ne: false } }).sort('name'),
  ]);
  const disabledValues = new Set(disabledDefaults.map((type) => type.value));
  res.json([
    ...defaultProductTypes.filter((type) => !disabledValues.has(type.value)),
    ...customTypes.map((type) => ({ value: type._id.toString(), name: type.name })),
  ]);
}));
app.post('/api/product-types', admin, wrap(async (req, res) => {
  const name = String(req.body.name || '').trim().replace(/\s+/g, ' ');
  if (!name || name.length > 40) return res.status(400).json({ error: 'Enter a product type name up to 40 characters' });
  const normalizedName = name.toLocaleLowerCase();
  if (defaultProductTypes.some((type) => type.name.toLocaleLowerCase() === normalizedName))
    return res.status(409).json({ error: 'That product type already exists' });
  try {
    const type = await ProductType.create({ name, normalizedName });
    res.status(201).json({ value: type._id.toString(), name: type.name });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ error: 'That product type already exists' });
    throw error;
  }
}));
app.delete('/api/product-types/:value', admin, wrap(async (req, res) => {
  const { value } = req.params;
  const defaultType = defaultProductTypes.find((type) => type.value === value);
  if (defaultType) {
    if (await Product.exists({ category: value }))
      return res.status(409).json({ error: 'This type is used by products. Delete or reassign those products first.' });
    await ProductType.findOneAndUpdate(
      { value, isDefault: true },
      { name: defaultType.name, normalizedName: defaultType.name.toLocaleLowerCase(), isDefault: true, active: false },
      { upsert: true, new: true },
    );
    return res.json({ ok: true });
  }
  if (!mongoose.isValidObjectId(value)) return res.status(404).json({ error: 'Product type not found' });
  const type = await ProductType.findOne({ _id: value, isDefault: { $ne: true } });
  if (!type) return res.status(404).json({ error: 'Product type not found' });
  if (await Product.exists({ category: value }))
    return res.status(409).json({ error: 'This type is used by products. Delete or reassign those products first.' });
  await ProductType.deleteOne({ _id: type._id });
  res.json({ ok: true });
}));

// Products
app.get('/api/products', wrap(async (req, res) =>
  res.json(await Product.find({ inStock: true }).sort('-createdAt'))));
app.get('/api/admin/products', admin, wrap(async (req, res) =>
  res.json(await Product.find().sort('-createdAt'))));
app.post('/api/products', admin, imageUpload.single('image'), wrap(async (req, res) => {
  const { name, category, weightTola, karat, makingPerTola, description } = req.body;
  const defaultType = defaultProductTypes.some((type) => type.value === category);
  const [customType, disabledType] = await Promise.all([
    mongoose.isValidObjectId(category) ? ProductType.exists({ _id: category, isDefault: { $ne: true } }) : null,
    defaultType ? ProductType.exists({ value: category, isDefault: true, active: false }) : null,
  ]);
  if ((defaultType && disabledType) || (!defaultType && !customType)) {
    if (req.file) await fs.promises.unlink(req.file.path);
    return res.status(400).json({ error: 'Choose a valid product type' });
  }
  if (req.file && !(await isValidImage(req.file))) {
    await fs.promises.unlink(req.file.path);
    return res.status(400).json({ error: 'The uploaded file is not a valid JPG, PNG, or WebP image' });
  }
  try {
    const product = await Product.create({
      name, category, weightTola, karat, makingPerTola, description,
      imageUrl: req.file ? '/uploads/' + req.file.filename : '',
    });
    res.status(201).json(product);
  } catch (error) {
    if (req.file) await fs.promises.unlink(req.file.path);
    throw error;
  }
}));
app.put('/api/products/:id/image', admin, imageUpload.single('image'), wrap(async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Choose an image to upload' });
  if (!(await isValidImage(req.file))) {
    await fs.promises.unlink(req.file.path);
    return res.status(400).json({ error: 'The uploaded file is not a valid JPG, PNG, or WebP image' });
  }
  const product = await Product.findById(req.params.id);
  if (!product) {
    await fs.promises.unlink(req.file.path);
    return res.status(404).json({ error: 'Product not found' });
  }
  const previousImage = product.imageUrl;
  product.imageUrl = '/uploads/' + req.file.filename;
  try {
    await product.save();
  } catch (error) {
    await fs.promises.unlink(req.file.path);
    throw error;
  }
  await removeProductImage(previousImage);
  res.json(product);
}));
app.delete('/api/products/:id/image', admin, wrap(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) return res.status(404).json({ error: 'Product not found' });
  const previousImage = product.imageUrl;
  product.imageUrl = '';
  await product.save();
  await removeProductImage(previousImage);
  res.json(product);
}));
app.patch('/api/products/:id/stock', admin, wrap(async (req, res) => {
  if (typeof req.body.inStock !== 'boolean')
    return res.status(400).json({ error: 'Choose whether the product is in stock' });
  const product = await Product.findByIdAndUpdate(req.params.id, { inStock: req.body.inStock }, { new: true, runValidators: true });
  if (!product) return res.status(404).json({ error: 'Product not found' });
  res.json(product);
}));
app.delete('/api/products/:id', admin, wrap(async (req, res) => {
  const product = await Product.findByIdAndDelete(req.params.id);
  if (product) await removeProductImage(product.imageUrl);
  res.json({ ok: true });
}));

// Customer enquiries
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 20 });
app.post('/api/enquiries', limiter, wrap(async (req, res) => {
  const b = req.body;
  if (!b.name || !String(b.name).trim()) return res.status(400).json({ error: 'Please enter your name' });
  const e = await Enquiry.create({
    name: String(b.name).slice(0, 80), phone: String(b.phone || '').slice(0, 20),
    piece: String(b.piece || '').slice(0, 40), karat: Number(b.karat) || 22,
    weight: Number(b.weight) || 0, estimate: Number(b.estimate) || 0,
    message: String(b.message || '').slice(0, 500),
  });
  res.status(201).json({ id: e._id });
}));
app.get('/api/enquiries', admin, wrap(async (req, res) =>
  res.json(await Enquiry.find().sort('-createdAt').limit(200))));
app.patch('/api/enquiries/:id', admin, wrap(async (req, res) => {
  const status = ['new', 'contacted', 'done'].includes(req.body.status) ? req.body.status : 'new';
  res.json(await Enquiry.findByIdAndUpdate(req.params.id, { status }, { new: true }));
}));

// Serve the built React app in production
app.use('/uploads', express.static(uploadDir, { maxAge: '1d', immutable: true }));
const dist = path.join(__dirname, '../client/dist');
app.use(express.static(dist));
app.get(/^\/(?!api).*/, (req, res, next) => res.sendFile(path.join(dist, 'index.html'), (e) => e && next()));

app.use((err, req, res, next) => {
  console.error(err);
  const status = err.name === 'ValidationError' || err.status === 400 || err instanceof multer.MulterError ? 400 : 500;
  res.status(status).json({ error: status === 400 ? err.message : 'Server error' });
});

const port = process.env.PORT || 5000;
mongoose.connect(process.env.MONGO_URI)
  .then(() => {
    live.start();
    app.listen(port, () => console.log('Royal Gold server on port ' + port));
  })
  .catch((e) => { console.error('MongoDB connection failed:', e.message); process.exit(1); });
