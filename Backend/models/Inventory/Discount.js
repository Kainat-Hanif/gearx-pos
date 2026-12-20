const mongoose = require('mongoose');
const discountSchema = new mongoose.Schema({
  name: { type: String, required: true },
  percentage: { type: Number, required: true },
  validUntil: { type: Date }
}, { timestamps: true });
module.exports = mongoose.model('Discount', discountSchema, 'discounts');