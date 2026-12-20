const mongoose = require('mongoose');
const storeSettingSchema = new mongoose.Schema({
  storeName: { type: String, required: true },
  currency: { type: String, default: 'PKR' },
  address: { type: String }
}, { timestamps: true });
module.exports = mongoose.model('StoreSetting', storeSettingSchema, 'store-settings');