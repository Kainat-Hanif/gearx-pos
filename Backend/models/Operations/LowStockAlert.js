const mongoose = require('mongoose');
const lowStockAlertSchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
  currentStock: { type: Number, required: true },
  threshold: { type: Number, required: true }
}, { timestamps: true });
module.exports = mongoose.model('LowStockAlert', lowStockAlertSchema, 'low-stock-alert');