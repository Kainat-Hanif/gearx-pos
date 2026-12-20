const mongoose = require('mongoose');
const taxSchema = new mongoose.Schema({
  taxName: { type: String, required: true },
  percentage: { type: Number, required: true }
}, { timestamps: true });
module.exports = mongoose.model('Tax', taxSchema, 'taxes');