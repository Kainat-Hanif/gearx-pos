const mongoose = require('mongoose');
const cashRegisterSessionSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  openingBalance: { type: Number, required: true },
  closingBalance: { type: Number },
  status: { type: String, default: 'Open' }
}, { timestamps: true });
module.exports = mongoose.model('CashRegisterSession', cashRegisterSessionSchema, 'cash-register-sessions');