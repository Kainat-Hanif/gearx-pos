const ActivityLog = require('../models/Logs/ActivityLog');
const AuditLog = require('../models/Logs/AuditLog');
const BackupLog = require('../models/Logs/BackupLog');
const SystemError = require('../models/Logs/SystemError');
const TaxReport = require('../models/Logs/TaxReport');

// 1. Activity Logs
exports.addActivityLog = async (req, res) => {
  try {
    const data = await ActivityLog.create(req.body);
    res.status(201).json({ success: true, data });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

exports.getActivityLogs = async (req, res) => {
  try {
    const data = await ActivityLog.find().populate('user', 'name email').sort({ timestamp: -1 });
    res.status(200).json({ success: true, count: data.length, data });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// 2. Audit Logs
exports.addAuditLog = async (req, res) => {
  try {
    const data = await AuditLog.create(req.body);
    res.status(201).json({ success: true, data });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

exports.getAuditLogs = async (req, res) => {
  try {
    const data = await AuditLog.find().sort({ timestamp: -1 });
    res.status(200).json({ success: true, count: data.length, data });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// 3. Backup Logs
exports.addBackupLog = async (req, res) => {
  try {
    const data = await BackupLog.create(req.body);
    res.status(201).json({ success: true, data });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

exports.getBackupLogs = async (req, res) => {
  try {
    const data = await BackupLog.find().sort({ backupDate: -1 });
    res.status(200).json({ success: true, count: data.length, data });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// 4. System Errors
exports.addSystemError = async (req, res) => {
  try {
    const data = await SystemError.create(req.body);
    res.status(201).json({ success: true, data });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

exports.getSystemErrors = async (req, res) => {
  try {
    const data = await SystemError.find().sort({ timestamp: -1 });
    res.status(200).json({ success: true, count: data.length, data });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// 5. Tax Reports
exports.addTaxReport = async (req, res) => {
  try {
    const data = await TaxReport.create(req.body);
    res.status(201).json({ success: true, data });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

exports.getTaxReports = async (req, res) => {
  try {
    const data = await TaxReport.find().sort({ generatedAt: -1 });
    res.status(200).json({ success: true, count: data.length, data });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};