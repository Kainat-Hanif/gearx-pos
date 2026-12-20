const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const Role = require('../models/Setup/Role');
const User = require('../models/Setup/User');
const StoreSetting = require('../models/Setup/StoreSetting');
const Supply = require('../models/Setup/Supply');
const Customer = require('../models/Setup/Customers'); // File naam check kar lein
const Tax = require('../models/Setup/Tax');
//* FIX (Customer delete): needed to check unpaid khata before deleting
const CustomerLedger = require('../models/Sales/CustomerLedger');

//* CHANGES APPLIED HERE: Added JWT secret fallback for auth & token middleware
const JWT_SECRET = process.env.JWT_SECRET || 'gearx_zamzam_autos_super_secret_key_2026';

// Generic Helper for Bulk or Single Insert
const createRecord = (Model) => async (req, res) => {
  try {
    const data = Array.isArray(req.body)
      ? await Model.insertMany(req.body)
      : await Model.create(req.body);
    res.status(201).json({ success: true, data });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

//* CHANGES APPLIED HERE: Hash user passwords with bcryptjs when creating users via addUser
const addUser = async (req, res) => {
  try {
    const hashIfNeeded = async (entry) => {
      if (!entry || !entry.password) return entry;
      const alreadyHashed =
        entry.password.startsWith('$2a$') || entry.password.startsWith('$2b$');
      if (alreadyHashed) return entry;
      return {
        ...entry,
        password: await bcrypt.hash(String(entry.password), 10),
      };
    };

    const payload = Array.isArray(req.body)
      ? await Promise.all(req.body.map(hashIfNeeded))
      : await hashIfNeeded(req.body);

    const data = Array.isArray(payload)
      ? await User.insertMany(payload)
      : await User.create(payload);

    res.status(201).json({ success: true, data });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const getAllRecords = (Model, populateField = '') => async (req, res) => {
  try {
    const query = Model.find();
    if (populateField) query.populate(populateField);
    const data = await query;
    res.status(200).json({ success: true, count: data.length, data });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

//* CHANGES APPLIED HERE: JWT Bearer token verification middleware inside setupController.js
const protect = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, message: 'Not authorized: Missing token' });
    }
    const token = authHeader.split(' ')[1];
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch (error) {
    return res.status(401).json({ success: false, message: 'Not authorized: Invalid or expired token' });
  }
};

//* CHANGES APPLIED HERE: Check for 'admin' and 'cashier' individually so non-empty users collection still seeds them
const seedDefaultAuthAccounts = async () => {
  try {
    let adminRole = await Role.findOne({ name: 'Admin' });
    if (!adminRole) {
      adminRole = await Role.create({
        name: 'Admin',
        permissions: ['dashboard', 'pos', 'inventory', 'sales', 'customers', 'expenses', 'setup'],
      });
    }

    let cashierRole = await Role.findOne({ name: 'Cashier' });
    if (!cashierRole) {
      cashierRole = await Role.create({
        name: 'Cashier',
        permissions: ['pos', 'inventory', 'sales', 'customers', 'expenses'],
      });
    }

    const adminExists = await User.findOne({
      $or: [{ name: /^admin$/i }, { email: 'admin@gearx.com' }],
    });
    if (!adminExists) {
      const adminPasswordHash = await bcrypt.hash('admin123', 10);
      await User.create({
        name: 'admin',
        email: 'admin@gearx.com',
        password: adminPasswordHash,
        role: adminRole._id,
      });
      console.log('✅ Seeded default Admin account (admin / admin123)');
    }

    const cashierExists = await User.findOne({
      $or: [{ name: /^cashier$/i }, { email: 'cashier@gearx.com' }],
    });
    if (!cashierExists) {
      const cashierPasswordHash = await bcrypt.hash('cashier123', 10);
      await User.create({
        name: 'cashier',
        email: 'cashier@gearx.com',
        password: cashierPasswordHash,
        role: cashierRole._id,
      });
      console.log('✅ Seeded default Cashier account (cashier / cashier123)');
    }
  } catch (err) {
    console.error('❌ Auth seed error:', err.message);
  }
};

//* CHANGES APPLIED HERE: POST /api/auth/login handler verifying username/email, password & role against MongoDB
const login = async (req, res) => {
  try {
    const { username, password, role: requestedRole } = req.body;
    if (!username || !password) {
      return res.status(400).json({ success: false, message: 'Username/Email and password are required' });
    }

    const identifier = String(username).trim();
    //* FIX: escape special characters so a username like "ali(" can't crash the login
    const safeName = identifier.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const user = await User.findOne({
      $or: [{ name: new RegExp(`^${safeName}$`, 'i') }, { email: identifier.toLowerCase() }],
    }).populate('role');

    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid username or password' });
    }

    const isHashed = user.password.startsWith('$2a$') || user.password.startsWith('$2b$');
    const isPasswordValid = isHashed
      ? await bcrypt.compare(password, user.password)
      : password === user.password;

    if (!isPasswordValid) {
      return res.status(401).json({ success: false, message: 'Invalid username or password' });
    }

    const userRoleName = user.role?.name || 'Cashier';
    if (requestedRole && userRoleName.toLowerCase() !== String(requestedRole).toLowerCase()) {
      return res.status(403).json({
        success: false,
        message: `This account does not have ${requestedRole} access`,
      });
    }

    const token = jwt.sign(
      { id: user._id, name: user.name, email: user.email, role: userRoleName },
      JWT_SECRET,
      { expiresIn: '12h' }
    );

    res.status(200).json({
      success: true,
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: userRoleName,
        permissions: user.role?.permissions || [],
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

//* FIX (Customer delete): DELETE /api/setup/customers/:id
// Blocks deletion while the customer still owes money on khata.
const deleteCustomer = async (req, res) => {
  try {
    //* FIX: ids like "ledger-ali" (ledger-only customers) are not valid MongoDB ids
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'This customer only exists in the ledger, not in the customers list.' });
    }
    const customer = await Customer.findById(req.params.id);
    if (!customer) return res.status(404).json({ success: false, message: 'Customer not found' });

    const filter = {
      $or: [{ customer: customer._id }, { customerName: customer.name }],
      archived: { $ne: true }
    };
    const entries = await CustomerLedger.find(filter);
    const balanceDue = entries.reduce((sum, e) => sum + (Number(e.debit) || 0) - (Number(e.credit) || 0), 0);
    if (balanceDue > 0) {
      return res.status(400).json({
        success: false,
        message: `${customer.name} still owes Rs ${balanceDue}. Clear the khata before deleting.`
      });
    }

    //* FIX: keep the khata history (archive it) instead of deleting it,
    // otherwise money already received from this customer vanishes from the Dashboard
    await CustomerLedger.updateMany(filter, { $set: { archived: true } });
    await Customer.findByIdAndDelete(customer._id);
    res.status(200).json({ success: true, message: 'Customer deleted' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

//* CHANGES APPLIED HERE: GET /api/auth/me handler returning verified JWT payload
const getMe = async (req, res) => {
  res.status(200).json({ success: true, user: req.user });
};

module.exports = {
  addRole: createRecord(Role),
  getRoles: getAllRecords(Role),
  //* CHANGES APPLIED HERE: Wired password-hashing addUser export
  addUser,
  getUsers: getAllRecords(User, 'role'),
  addStoreSetting: createRecord(StoreSetting),
  getStoreSettings: getAllRecords(StoreSetting),
  addSupply: createRecord(Supply),
  getSupplies: getAllRecords(Supply),
  addCustomer: createRecord(Customer),
  getCustomers: getAllRecords(Customer),
  deleteCustomer, //* FIX (Customer delete)
  addTax: createRecord(Tax),
  getTaxes: getAllRecords(Tax),
  //* CHANGES APPLIED HERE: Exported auth helpers & middleware
  protect,
  seedDefaultAuthAccounts,
  login,
  getMe,
};