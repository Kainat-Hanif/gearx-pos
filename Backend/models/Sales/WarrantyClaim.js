const mongoose = require('mongoose');
const warrantyClaimSchema = new mongoose.Schema({
  customer: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer' },
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
  issueDescription: { type: String, required: true },
  status: { type: String, default: 'Pending' }
}, { timestamps: true });
module.exports = mongoose.model('WarrantyClaim', warrantyClaimSchema, 'warrenty-claims'); // user's exact spelling