const mongoose = require('mongoose');
//* CHANGES EXTRA FIELDS ARE ADDED

const productSchema = new mongoose.Schema({
  name: { type: String, required: true },
  sku: { type: String, unique: true, sparse: true },
  cost: { type: Number, required: true, default: 0 }, // Wholesale purchasing cost
  price: { type: Number, required: true }, // Selling retail price
  stock: { type: Number, default: 0 },
  category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category' },
  categoryName: { type: String, default: 'General' }
}, { timestamps: true });

module.exports = mongoose.model('Product', productSchema, 'products');