const mongoose = require('mongoose');

// * EXTRA FIELDS ARE ADDED 
const paymentHistorySchema = new mongoose.Schema({
  sale: { type: mongoose.Schema.Types.ObjectId, ref: 'Sale' },
  customer: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer' },
  customerName: { type: String, required: true },
  amountPaid: { type: Number, required: true },
  date: { type: Date, default: Date.now },
  dateString: { type: String, required: true } // e.g., "22 Nov 2026"
}, { timestamps: true });

module.exports = mongoose.model('PaymentHistory', paymentHistorySchema, 'payment-histories');