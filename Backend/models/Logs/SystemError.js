const mongoose = require('mongoose');
const systemErrorSchema = new mongoose.Schema({
  errorMessage: { type: String, required: true },
  stackTrace: { type: String },
  timestamp: { type: Date, default: Date.now }
}, { timestamps: true });
module.exports = mongoose.model('SystemError', systemErrorSchema, 'system_errors');