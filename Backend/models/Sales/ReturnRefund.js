const mongoose = require('mongoose');
const returnRefundSchema = new mongoose.Schema({
  sale: { type: mongoose.Schema.Types.ObjectId, ref: 'Sale' },
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
  amountRefunded: { type: Number, required: true },
  reason: { type: String }
}, { timestamps: true });
module.exports = mongoose.model('ReturnRefund', returnRefundSchema, 'returns-refunds');