const mongoose = require('mongoose');

const lowStockAlertSchema = new mongoose.Schema({
  product: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product',
    required: true
  },
  currentStock: {
    type: Number,
    required: true
  },
  threshold: {
    type: Number,
    default: 5
  },
  status: {
    type: String,
    enum: ['active', 'resolved'],
    default: 'active'
  }
}, { timestamps: true });

module.exports = mongoose.model('LowStockAlert', lowStockAlertSchema, 'low-stock-alerts');