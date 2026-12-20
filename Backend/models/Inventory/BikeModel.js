const mongoose = require('mongoose');
const bikeModelSchema = new mongoose.Schema({
  brand: { type: String, required: true },
  modelName: { type: String, required: true },
  year: { type: Number }
}, { timestamps: true });
module.exports = mongoose.model('BikeModel', bikeModelSchema, 'bike-models');