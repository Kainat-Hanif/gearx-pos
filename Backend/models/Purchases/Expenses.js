const mongoose = require('mongoose');

// * EXTRA FIELDS ARE ADDED
const expenseSchema = new mongoose.Schema({
  title: { type: String, required: true },
  category: { type: String, default: 'General' }, // Utilities, Maintenance, Rent, General
  amount: { type: Number, required: true },
  date: { type: Date, default: Date.now },
  dateString: { type: String }, // e.g., "22 Nov 2026"
  dateLabel: { type: String }, //* FIX: date picked on the Expenses page (was silently dropped before)
  addedBy: { type: String, default: 'Admin' },
  description: { type: String }
}, { timestamps: true });

module.exports = mongoose.model('Expense', expenseSchema, 'expenses');