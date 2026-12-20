const mongoose = require('mongoose');
const shiftHandoverSchema = new mongoose.Schema({
  fromUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  toUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  cashAmount: { type: Number, required: true },
  notes: { type: String }
}, { timestamps: true });
module.exports = mongoose.model('ShiftHandover', shiftHandoverSchema, 'shift-handovers');