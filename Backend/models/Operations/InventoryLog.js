const mongoose = require('mongoose');
const inventoryLogSchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
  changeType: { type: String }, 
  quantityChanged: { type: Number, required: true }
}, { timestamps: true });
module.exports = mongoose.model('InventoryLog', inventoryLogSchema, 'inventory-logs');