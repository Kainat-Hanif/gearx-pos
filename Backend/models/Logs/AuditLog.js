const mongoose = require('mongoose');
const auditLogSchema = new mongoose.Schema({
  entityChanged: { type: String, required: true }, 
  changes: { type: String, required: true },
  timestamp: { type: Date, default: Date.now }
}, { timestamps: true });
module.exports = mongoose.model('AuditLog', auditLogSchema, 'audit-logs');