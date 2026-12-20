const mongoose = require('mongoose');

const categorySchema = new mongoose.Schema({
  name: { type: String, required: true },
  description: { type: String }
}, { timestamps: true });

// Yeh is collection ka naam Atlas mein 'categories' rakh dega
module.exports = mongoose.model('Category', categorySchema, 'categories');