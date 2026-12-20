const mongoose = require('mongoose');
require('dotenv').config();

// Humaray tamam models 
//-------- INVENTORY-----------
const Category = require('./models/Inventory/Category'); 
const Product = require('./models/Inventory/Products');  
const Barcode = require('./models/Inventory/Barcode');
const BikeM = require('./models/Inventory/BikeModel');
const Discout = require('./models/Inventory/Discount');

//------ LOGS-------------
const Activity = require('./models/Logs/ActivityLog');
const Audit = require('./models/Logs/AuditLog');
const Backup = require('./models/Logs/BackupLog');
const System = require('./models/Logs/SystemError');
const Tax = require('./models/Logs/TaxReport');

//-------OPERATIONS---------
const Cash = require('./models/Operations/CashRegisterSession');
const Inventory = require('./models/Operations/InventoryLog');
const LowStock = require('./models/Operations/LowStockAlert');
const notify = require('./models/Operations/Notification');
const Shift = require('./models/Operations/ShiftHandover');

//-------PURCHASES----------
const Expense = require('./models/Purchases/Expenses');   
const purchase = require('./models/Purchases/PurchaseOrder');
const Supply = require('./models/Purchases/SupplierPayment');

//--------SALES--------- 
const CustomerLed = require('./models/Sales/CustomerLedger');
const Payment = require('./models/Sales/PaymentHistory');
const Refund = require('./models/Sales/ReturnRefund');
const sales = require('./models/Sales/Sale');
const item = require('./models/Sales/SalesItem');
const claim = require('./models/Sales/WarrantyClaim');

//---------SETUP------- 
const Customer = require('./models/Setup/Customers');  
const roles = require('./models/Setup/Role');
const setting = require('./models/Setup/StoreSetting');
const supplier = require('./models/Setup/Supply');
const taxes = require('./models/Setup/Tax');
const users = require('./models/Setup/User');

const seedData = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('Seeding ke liye Database connect ho gaya...');

    // Fetch existing or sample references to maintain schema relationships cleanly
    const existingProduct = await Product.findOne();
    const existingCustomer = await Customer.findOne();
    const prodId = existingProduct ? existingProduct._id : new mongoose.Types.ObjectId();
    const custId = existingCustomer ? existingCustomer._id : new mongoose.Types.ObjectId();
    //Database se koi bhi pehle se mojood role find kar lein taake error na aaye
    const existingRole = await roles.findOne();
    const roleId = existingRole ? existingRole._id : new mongoose.Types.ObjectId();

    // 1. Recover / Add Expenses (Multiple records)
    await Expense.insertMany([
      { title: 'Shop Rent', amount: 25000, description: 'Monthly shop rent for Sahiwal branch' },
      { title: 'Electricity Bill', amount: 8500, description: 'October utility bill' },
      { title: 'Internet & Wi-Fi', amount: 2500, description: 'Monthly fiber connection' },
      { title: 'Tool Repair & Maintenance', amount: 4500, description: 'Fixed diagnostic scanner' },
      { title: 'Shop Signage', amount: 12000, description: 'New branding banner outside' }
    ]);

    // 2. Setup: Roles & Users
    const rolesData = await roles.insertMany([
      { name: 'System Admin', permissions: ['all'] },
      { name: 'Cashier', permissions: ['sales', 'inventory', 'customers'] },
      { name: 'Inventory Manager', permissions: ['inventory', 'purchases'] }
    ]);

    const usersData = await users.insertMany([
      { name: 'Kainat Hanif', email: 'kainat@gearx.com', password: 'hashedpassword123', role: rolesData[0]._id },
      { name: 'Hanzala Tahir', email: 'hanzala@gearx.com', password: 'hashedpassword456', role: rolesData[1]._id },
      { name: 'Ali Ahmed', email: 'ali@gearx.com', password: 'hashedpassword789', role: rolesData[2]._id },
      { name: 'Usman Ali', email: 'usman@gearx.com', password: 'password999', role: roleId}, // Fixed index
      { name: 'Ayesha Malik', email: 'ayesha@gearx.com', password: 'password888', role: roleId }  // Fixed index
    ]);

    // 3. Setup: Store Settings, Suppliers, Taxes
    await setting.insertMany([
      { storeName: 'GearX POS - Sahiwal Branch', currency: 'PKR', address: 'Main University Road, Sahiwal' },
      { storeName: 'GearX POS - Warehouse', currency: 'PKR', address: 'Industrial Zone, Lahore' }
    ]);

    const supplierData = await supplier.insertMany([
      { supplierName: 'Atlas Honda Distributors', contactNumber: '0300-1112223' },
      { supplierName: 'Yamaha Pakistan Parts', contactNumber: '0321-4445566' }
    ]);

    await taxes.insertMany([
      { taxName: 'Standard GST', percentage: 18 },
      { taxName: 'Additional Sales Tax', percentage: 3 }
    ]);

    // 4. Inventory Extras: Barcodes, Bike Models, Discounts
    await Barcode.insertMany([
      { product: prodId, code: '8901234567891' },
      { product: prodId, code: '8901234567892' }
    ]);

    await BikeM.insertMany([
      { make: 'Honda', modelName: 'CG 125', year: 2026 },
      { make: 'Yamaha', modelName: 'YBR 125G', year: 2025 },
      { make: 'Suzuki', modelName: 'GS 150', year: 2024 }
    ]);

    await Discout.insertMany([
      { name: 'Winter Service Sale', percentage: 10, validUntil: new Date('2026-12-31') },
      { name: 'Eid Special Discount', percentage: 15, validUntil: new Date('2026-06-30') }
    ]);

    // 5. Purchases & Supplier Payments
    const purchaseOrderData = await purchase.insertMany([
      { supplier: supplierData[0]._id, totalAmount: 75000, status: 'Completed' },
      { supplier: supplierData[1]._id, totalAmount: 45000, status: 'Pending' }
    ]);

    await Supply.insertMany([ // SupplierPayment
      { supplier: supplierData[0]._id, amountPaid: 75000, paymentDate: new Date() },
      { supplier: supplierData[1]._id, amountPaid: 20000, paymentDate: new Date() }
    ]);

    // 6. Sales, Sales Items, Payments, Refunds, Customer Ledgers, Warranty Claims
    const saleData = await sales.insertMany([
      { customer: custId, totalAmount: 2500, paymentMethod: 'Cash' },
      { customer: custId, totalAmount: 4800, paymentMethod: 'Online Transfer' },
      { customer: custId, totalAmount: 6200, paymentMethod: 'Cash' }
    ]);

    await item.insertMany([ // Sales-items
      { sale: saleData[0]._id, product: prodId, quantity: 2, price: 1250 },
      { sale: saleData[1]._id, product: prodId, quantity: 4, price: 1200 },
      { sale: saleData[2]._id, product: prodId, quantity: 5, price: 1240 }
    ]);

    await Payment.insertMany([ // Payment-history
      { sale: saleData[0]._id, amountPaid: 2500, date: new Date() },
      { sale: saleData[1]._id, amountPaid: 4800, date: new Date() }
    ]);

    await CustomerLed.insertMany([
      { customer: custId, transactionType: 'Debit', amount: 2500 },
      { customer: custId, transactionType: 'Credit', amount: 1500 }
    ]);

    await Refund.insertMany([
      { sale: saleData[0]._id, product: prodId, amountRefunded: 500, reason: 'Incorrect size' },
      { sale: saleData[1]._id, product: prodId, amountRefunded: 1200, reason: 'Defective piece' }
    ]);

    await claim.insertMany([ // warrenty-claims
      { customer: custId, product: prodId, issueDescription: 'Spark plug stopped working within 1 week', status: 'Pending' },
      { customer: custId, product: prodId, issueDescription: 'Clutch cable snapped prematurely', status: 'Approved' }
    ]);

    // 7. Operations: Cash Register, Inventory Logs, Low Stock, Notifications, Shifts
    await Cash.insertMany([
      { user: usersData[1]._id, openingBalance: 5000, closingBalance: 12500, status: 'Closed' },
      { user: usersData[1]._id, openingBalance: 4000, status: 'Open' }
    ]);

    await Inventory.insertMany([
      { product: prodId, changeType: 'Stock Added', quantityChanged: 50 },
      { product: prodId, changeType: 'Stock Sold', quantityChanged: -2 }
    ]);

    await LowStock.insertMany([
      { product: prodId, currentStock: 2, threshold: 5 },
      { product: prodId, currentStock: 1, threshold: 10 }
    ]);

    await notify.insertMany([
      { message: 'Alert: Clutch cables are running low in stock!', user: usersData[0]._id, isRead: false },
      { message: 'New purchase order successfully approved.', user: usersData[0]._id, isRead: true }
    ]);

    await Shift.insertMany([
      { fromUser: usersData[1]._id, toUser: usersData[0]._id, cashAmount: 7500, notes: 'Morning shift closed successfully' },
      { fromUser: usersData[0]._id, toUser: usersData[2]._id, cashAmount: 12500, notes: 'Evening shift handover' }
    ]);

    // 8. Logs & Reports
    await Activity.insertMany([
      { user: usersData[0]._id, action: 'System Login' },
      { user: usersData[1]._id, action: 'Generated Invoice #GX-001' }
    ]);

    await Audit.insertMany([
      { entityChanged: 'Product Price', changes: 'Increased CG 125 brake pad price by 10%' },
      { entityChanged: 'User Role', changes: 'Assigned Cashier permissions to Hanzala' }
    ]);

    await Backup.insertMany([
      { status: 'Success', fileSize: '24MB' },
      { status: 'Success', fileSize: '26MB' }
    ]);

    await System.insertMany([
      { errorMessage: 'Thermal printer disconnected', stackTrace: 'Error at /api/print:24' },
      { errorMessage: 'Database query timeout warning', stackTrace: 'Warning at /api/sales:112' }
    ]);

    await Tax.insertMany([
      { period: 'September 2026', totalTaxCollected: 3800 },
      { period: 'October 2026', totalTaxCollected: 4500 }
    ]);

    console.log('✅ Zabardast! Saari 30 collections ka naya data safely add ho gaya hai!');
    process.exit(0);
  } catch (error) {
    console.error('❌ Data dalne mein masla aaya:', error);
    process.exit(1);
  }
};

seedData();