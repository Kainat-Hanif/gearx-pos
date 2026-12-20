const PurchaseOrder = require('../models/Purchases/PurchaseOrder');
const SupplierPayment = require('../models/Purchases/SupplierPayment');
const Expense = require('../models/Purchases/Expenses');

// Purchase Orders
exports.addPurchaseOrder = async (req, res) => {
  try {
    const data = Array.isArray(req.body)
      ? await PurchaseOrder.insertMany(req.body)
      : await PurchaseOrder.create(req.body);
    res.status(201).json({ success: true, data });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

exports.getPurchaseOrders = async (req, res) => {
  try {
    const data = await PurchaseOrder.find().populate('supplier', 'supplierName contactNumber');
    res.status(200).json({ success: true, count: data.length, data });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Supplier Payments
exports.addSupplierPayment = async (req, res) => {
  try {
    const data = Array.isArray(req.body)
      ? await SupplierPayment.insertMany(req.body)
      : await SupplierPayment.create(req.body);
    res.status(201).json({ success: true, data });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

exports.getSupplierPayments = async (req, res) => {
  try {
    const data = await SupplierPayment.find().populate('supplier', 'supplierName');
    res.status(200).json({ success: true, count: data.length, data });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Shop Expenses
//* FIX: the Expenses page sends the picked day as dateLabel ("04 Dec 2026").
// Copy it into `date` and `dateString` too, so the stored date matches the picked day
// (before, `date` was always the moment of saving, so the list was sorted wrongly).
const MONTHS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
const withExpenseDate = (body) => {
  if (!body || typeof body.dateLabel !== 'string') return body;
  const m = body.dateLabel.trim().match(/^(\d{1,2})\s+([A-Za-z]{3})[a-z]*\s+(\d{4})$/);
  if (!m || MONTHS[m[2].toLowerCase()] === undefined) return body;
  // 07:00 UTC = 12:00 noon in Pakistan, so the day never shifts because of time zones
  const date = new Date(Date.UTC(Number(m[3]), MONTHS[m[2].toLowerCase()], Number(m[1]), 7, 0, 0));
  return { ...body, date, dateString: body.dateLabel.trim() };
};

exports.addExpense = async (req, res) => {
  try {
    const data = Array.isArray(req.body)
      ? await Expense.insertMany(req.body.map(withExpenseDate))
      : await Expense.create(withExpenseDate(req.body));
    res.status(201).json({ success: true, data });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

exports.getExpenses = async (req, res) => {
  try {
    const data = await Expense.find().sort({ date: -1 });
    res.status(200).json({ success: true, count: data.length, data });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateExpense = async (req, res) => {
  try {
    const updated = await Expense.findByIdAndUpdate(req.params.id, withExpenseDate(req.body), { new: true });
    if (!updated) return res.status(404).json({ success: false, message: 'Expense not found' });
    res.status(200).json({ success: true, data: updated });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

exports.deleteExpense = async (req, res) => {
  try {
    const deleted = await Expense.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ success: false, message: 'Expense not found' });
    res.status(200).json({ success: true, message: 'Expense deleted' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};