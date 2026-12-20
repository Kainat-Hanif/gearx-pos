const mongoose = require('mongoose');
const barcodeSchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
  code: { type: String, required: true, unique: true }
}, { timestamps: true });
module.exports = mongoose.model('Barcode', barcodeSchema, 'barcodes');