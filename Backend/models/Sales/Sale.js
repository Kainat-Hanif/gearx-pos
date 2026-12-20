const mongoose = require('mongoose');

// * EXTRA FIELDS ARE ADDED

const saleSchema = new mongoose.Schema({
  invoiceId: { type: String, required: true, unique: true }, // e.g., INV-7888
  customer: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer' },
  customerName: { type: String, default: 'Walk-in Customer' },
  items: [
    {
      product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
      name: { type: String, required: true },
      cost: { type: Number, default: 0 },
      price: { type: Number, required: true },
      quantity: { type: Number, required: true }
    }
  ],
  subtotal: { type: Number, default: 0 },
  discount: { type: Number, default: 0 },
  tax: { type: Number, default: 0 },
  totalAmount: { type: Number, required: true },
  grandTotal: { type: Number, required: true },
  paymentMethod: { type: String, enum: ['Cash', 'Credit'], default: 'Cash' },
  billDate: { type: String }, // YYYY-MM-DD for exact daily profit filtering
  createdAtLabel: { type: String } // e.g., "2026-11-22 01:03 PM"
}, { timestamps: true });

module.exports = mongoose.model('Sale', saleSchema, 'sales');