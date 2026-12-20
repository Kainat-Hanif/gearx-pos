const mongoose = require('mongoose');

// * EXTRA FIELDS ARE ADDED
const customerLedgerSchema = new mongoose.Schema({
  customer: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer' },
  customerName: { type: String, required: true },
  transactionType: { type: String, enum: ['Debit', 'Credit'], required: true },
  date: { type: String, required: true },
  invoice: { type: String, default: 'Payment' }, // INV-xxxx or "Payment"
  debit: { type: Number, default: 0 },
  credit: { type: Number, default: 0 },
  amount: { type: Number, required: true },
  sourceInvoiceId: { type: String },
  //* FIX: set when the customer is deleted. The entry is hidden on the Customers page,
  // but its money still counts on the Dashboard (a received payment must not disappear)
  archived: { type: Boolean, default: false }
}, { timestamps: true });

module.exports = mongoose.model('CustomerLedger', customerLedgerSchema, 'customer-ledgers');