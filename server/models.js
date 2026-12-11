const mongoose = require('mongoose');
const { Schema, model } = mongoose;

const Rate = model('Rate', new Schema({
  k24PerTola: { type: Number, required: true, min: 1 },
  updatedAt: { type: Date, default: Date.now },
}));

const ProductType = model('ProductType', new Schema({
  value: { type: String, unique: true, sparse: true },
  name: { type: String, required: true, trim: true, maxlength: 40 },
  normalizedName: { type: String, required: true, unique: true },
  isDefault: { type: Boolean, default: false },
  active: { type: Boolean, default: true },
}));

const Product = model('Product', new Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  category: { type: String, required: true, maxlength: 40 },
  weightTola: { type: Number, required: true, min: 0.05 },
  karat: { type: Number, enum: [18, 21, 22, 24], default: 22 },
  makingPerTola: { type: Number, default: 10000, min: 0 },
  description: { type: String, maxlength: 300, default: '' },
  imageUrl: { type: String, maxlength: 80, default: '' },
  inStock: { type: Boolean, default: true },
}, { timestamps: true }));

const Enquiry = model('Enquiry', new Schema({
  name: { type: String, required: true, maxlength: 80 },
  phone: { type: String, maxlength: 20, default: '' },
  piece: { type: String, maxlength: 40, default: '' },
  karat: { type: Number, default: 22 },
  weight: { type: Number, default: 0 },
  estimate: { type: Number, default: 0 },
  message: { type: String, maxlength: 500, default: '' },
  status: { type: String, enum: ['new', 'contacted', 'done'], default: 'new' },
}, { timestamps: true }));

module.exports = { Rate, ProductType, Product, Enquiry };
