const mongoose = require('mongoose');
const purchaseOrderSchema = new mongoose.Schema({
  supplier: { type: mongoose.Schema.Types.ObjectId, ref: 'Supply' },
  totalAmount: { type: Number, required: true },
  status: { type: String, default: 'Pending' }
}, { timestamps: true });
module.exports = mongoose.model('PurchaseOrder', purchaseOrderSchema, 'purchase-orders');