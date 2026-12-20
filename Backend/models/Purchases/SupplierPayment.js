const mongoose = require('mongoose');
const supplierPaymentSchema = new mongoose.Schema({
  supplier: { type: mongoose.Schema.Types.ObjectId, ref: 'Supply' },
  amountPaid: { type: Number, required: true },
  paymentDate: { type: Date, default: Date.now }
}, { timestamps: true });
module.exports = mongoose.model('SupplierPayment', supplierPaymentSchema, 'supplier-payments');