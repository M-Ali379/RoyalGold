require('dotenv').config();
const mongoose = require('mongoose');
const { Rate, Product } = require('./models');
(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  await Rate.deleteMany({});
  await Rate.create({ k24PerTola: 500000 }); // SAMPLE rate: update from the Admin page
  await Product.deleteMany({});
  await Product.insertMany([
    { name: 'Classic solitaire ring', category: 'ring', weightTola: 0.6, makingPerTola: 14000, description: 'Plain band with a raised setting.' },
    { name: 'Textured bangle pair', category: 'bangle', weightTola: 3, makingPerTola: 9000, description: 'Hand-finished pair for weddings and Eid.' },
    { name: 'Bridal necklace set', category: 'neck', weightTola: 6, makingPerTola: 13000, description: 'Necklace, earrings and tika.' },
    { name: 'Light drop earrings', category: 'ear', weightTola: 0.8, makingPerTola: 12000, description: 'Everyday wear.' },
  ]);
  console.log('Seeded sample rate and products');
  process.exit(0);
})();
