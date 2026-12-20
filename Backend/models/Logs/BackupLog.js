const mongoose = require('mongoose');
const backupLogSchema = new mongoose.Schema({
  backupDate: { type: Date, default: Date.now },
  status: { type: String, required: true }, 
  fileSize: { type: String }
}, { timestamps: true });
module.exports = mongoose.model('BackupLog', backupLogSchema, 'backup-logs');