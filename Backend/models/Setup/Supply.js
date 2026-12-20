const mongoose = require('mongoose');
const supplySchema = new mongoose.Schema({
  supplierName: { type: String, required: true },
  contactNumber: { type: String, required: true }
}, { timestamps: true });
module.exports = mongoose.model('Supply', supplySchema, 'supplies');