const Category = require('../models/Inventory/Category');
const BikeModel = require('../models/Inventory/BikeModel');
const Product = require('../models/Inventory/Products');
const Barcode = require('../models/Inventory/Barcode');
const LowStockAlert = require('../models/Inventory/LowStockAlert');
const Discount = require('../models/Inventory/Discount');

exports.addBarcode = async (req, res) => {
  try {
    const data = Array.isArray(req.body)
      ? await Barcode.insertMany(req.body)
      : await Barcode.create(req.body);
    res.status(201).json({ success: true, data });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

exports.addDiscount = async (req, res) => {
  try {
    const data = Array.isArray(req.body)
      ? await Discount.insertMany(req.body)
      : await Discount.create(req.body);
    res.status(201).json({ success: true, data });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

exports.addCategory = async (req, res) => {
  try {
    const data = Array.isArray(req.body)
      ? await Category.insertMany(req.body)
      : await Category.create(req.body);
    res.status(201).json({ success: true, data });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

exports.getCategories = async (req, res) => {
  try {
    const data = await Category.find();
    res.status(200).json({ success: true, count: data.length, data });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.addBikeModel = async (req, res) => {
  try {
    const data = Array.isArray(req.body)
      ? await BikeModel.insertMany(req.body)
      : await BikeModel.create(req.body);
    res.status(201).json({ success: true, data });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

exports.addProduct = async (req, res) => {
  try {
    const normalize = (item) => ({
      ...item,
      sku: item.sku || `SKU-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      cost: Number(item.cost) || 0,
      price: Number(item.price) || 0,
      stock: Number(item.stock) || 0,
      categoryName: item.categoryName || (typeof item.category === 'string' && item.category.length !== 24 ? item.category : 'General'),
      category: typeof item.category === 'string' && item.category.length === 24 ? item.category : undefined,
    });

    const payload = Array.isArray(req.body)
      ? req.body.map(normalize)
      : normalize(req.body);

    const data = Array.isArray(payload)
      ? await Product.insertMany(payload)
      : await Product.create(payload);

    res.status(201).json({ success: true, data });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

exports.getProducts = async (req, res) => {
  try {
    const data = await Product.find().populate('category', 'name').sort({ createdAt: -1 });
    res.status(200).json({ success: true, count: data.length, data });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateProduct = async (req, res) => {
  try {
    const updates = { ...req.body };
    if (updates.cost !== undefined) updates.cost = Number(updates.cost);
    if (updates.price !== undefined) updates.price = Number(updates.price);
    if (updates.stock !== undefined) updates.stock = Number(updates.stock);
    //* FIX: an empty SKU would clash with other empty SKUs (sku is unique) - keep the old one
    if (typeof updates.sku === 'string' && updates.sku.trim() === '') delete updates.sku;
    if (typeof updates.category === 'string' && updates.category.length !== 24) {
      updates.categoryName = updates.category;
      delete updates.category;
    }

    const updated = await Product.findByIdAndUpdate(req.params.id, updates, { new: true });
    if (!updated) return res.status(404).json({ success: false, message: 'Product not found' });
    res.status(200).json({ success: true, data: updated });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

exports.deleteProduct = async (req, res) => {
  try {
    const deleted = await Product.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ success: false, message: 'Product not found' });

    //* FIX (Bug 2): remove records that only make sense while the product exists
    // (sales keep their own copy of name/price in sale.items, so sales history stays intact)
    await LowStockAlert.deleteMany({ product: deleted._id });
    await Barcode.deleteMany({ product: deleted._id });

    res.status(200).json({ success: true, message: 'Product deleted' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.addLowStockAlert = async (req, res) => {
  try {
    const data = Array.isArray(req.body)
      ? await LowStockAlert.insertMany(req.body)
      : await LowStockAlert.create(req.body);
    res.status(201).json({ success: true, data });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

exports.getLowStockAlerts = async (req, res) => {
  try {
    const data = await LowStockAlert.find().populate('product', 'name sku');
    res.status(200).json({ success: true, count: data.length, data });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};