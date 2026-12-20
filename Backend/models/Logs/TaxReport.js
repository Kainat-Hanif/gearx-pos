const mongoose = require('mongoose');
const taxReportSchema = new mongoose.Schema({
  period: { type: String, required: true }, 
  totalTaxCollected: { type: Number, required: true },
  generatedAt: { type: Date, default: Date.now }
}, { timestamps: true });
module.exports = mongoose.model('TaxReport', taxReportSchema, 'tax-reports');