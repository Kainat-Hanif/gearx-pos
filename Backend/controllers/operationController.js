const CashRegisterSession = require('../models/Operations/CashRegisterSession');
const InventoryLog = require('../models/Operations/InventoryLog');
const Notification = require('../models/Operations/Notification');
const ShiftHandover = require('../models/Operations/ShiftHandover');

// 1. Cash Register Sessions (Open / Close Shift)
exports.addSession = async (req, res) => {
  try {
    const data = await CashRegisterSession.create(req.body);
    res.status(201).json({ success: true, data });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

exports.getSessions = async (req, res) => {
  try {
    const data = await CashRegisterSession.find().populate('user', 'name email').sort({ createdAt: -1 });
    res.status(200).json({ success: true, count: data.length, data });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.closeSession = async (req, res) => {
  try {
    const data = await CashRegisterSession.findByIdAndUpdate(
      req.params.id,
      { closingBalance: req.body.closingBalance, status: 'Closed' },
      { new: true }
    );
    res.status(200).json({ success: true, data });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

// 2. Inventory Logs (Stock In / Out Audit)
exports.addInventoryLog = async (req, res) => {
  try {
    const data = await InventoryLog.create(req.body);
    res.status(201).json({ success: true, data });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

exports.getInventoryLogs = async (req, res) => {
  try {
    const data = await InventoryLog.find().populate('product', 'name sku').sort({ createdAt: -1 });
    res.status(200).json({ success: true, count: data.length, data });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// 3. Notifications
exports.addNotification = async (req, res) => {
  try {
    const data = await Notification.create(req.body);
    res.status(201).json({ success: true, data });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

exports.getNotifications = async (req, res) => {
  try {
    const data = await Notification.find().populate('user', 'name').sort({ createdAt: -1 });
    res.status(200).json({ success: true, count: data.length, data });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.markNotificationRead = async (req, res) => {
  try {
    const data = await Notification.findByIdAndUpdate(req.params.id, { isRead: true }, { new: true });
    res.status(200).json({ success: true, data });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

// 4. Shift Handovers
exports.addShiftHandover = async (req, res) => {
  try {
    const data = await ShiftHandover.create(req.body);
    res.status(201).json({ success: true, data });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

exports.getShiftHandovers = async (req, res) => {
  try {
    const data = await ShiftHandover.find()
      .populate('fromUser', 'name')
      .populate('toUser', 'name')
      .sort({ createdAt: -1 });
    res.status(200).json({ success: true, count: data.length, data });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};