const mongoose = require('mongoose');
const salesItemSchema = new mongoose.Schema({
  sale: { type: mongoose.Schema.Types.ObjectId, ref: 'Sale' },
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
  quantity: { type: Number, required: true },
  price: { type: Number, required: true }
}, { timestamps: true });
module.exports = mongoose.model('SalesItem', salesItemSchema, 'sales-items');