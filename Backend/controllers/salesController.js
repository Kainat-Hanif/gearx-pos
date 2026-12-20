const Sale = require('../models/Sales/Sale');
const SalesItem = require('../models/Sales/SalesItem');
const PaymentHistory = require('../models/Sales/PaymentHistory');
const CustomerLedger = require('../models/Sales/CustomerLedger');
const ReturnRefund = require('../models/Sales/ReturnRefund');
const WarrantyClaim = require('../models/Sales/WarrantyClaim');
const Product = require('../models/Inventory/Products');
const LowStockAlert = require('../models/Inventory/LowStockAlert');

// Complete POS Sale Transaction
exports.createSale = async (req, res) => {
  try {
    const {
      invoiceId,
      customer,
      customerName,
      subtotal,
      discount,
      tax,
      totalAmount,
      grandTotal,
      paymentMethod,
      amountPaid,
      billDate,
      createdAtLabel,
      items
    } = req.body;

    const finalGrandTotal = Number(grandTotal ?? totalAmount ?? 0);
    //* FIX: invoiceId is unique in the schema; if the random number is already used, pick a new one
    let finalInvoiceId = invoiceId || `INV-${Math.floor(1000 + Math.random() * 9000)}`;
    while (await Sale.exists({ invoiceId: finalInvoiceId })) {
      finalInvoiceId = `INV-${Math.floor(10000 + Math.random() * 90000)}`;
    }
    const validCustomerId = typeof customer === 'string' && customer.length === 24 ? customer : undefined;
    const resolvedCustomerName = customerName || 'Walk-in Customer';
    const todayIso = billDate || new Date().toISOString().slice(0, 10);

    const normalizedItems = Array.isArray(items)
      ? items.map((item) => ({
          product: typeof (item.product || item.id) === 'string' && (item.product || item.id).length === 24
            ? (item.product || item.id)
            : undefined,
          name: item.name || 'Spare Part',
          cost: Number(item.cost) || 0,
          price: Number(item.price) || 0,
          quantity: Number(item.quantity ?? item.qty) || 1
        }))
      : [];

    //* FIX (Bug 3): block the sale if any cart product no longer exists in MongoDB
    // (e.g. product was deleted while it was sitting in a localStorage cart)
    const productIds = normalizedItems.filter((i) => i.product).map((i) => i.product);
    if (productIds.length > 0) {
      const existing = await Product.find({ _id: { $in: productIds } }).select('_id name stock');
      const existingIds = new Set(existing.map((p) => String(p._id)));
      const missing = normalizedItems.filter((i) => i.product && !existingIds.has(String(i.product)));
      if (missing.length > 0) {
        return res.status(400).json({
          success: false,
          message: `These items no longer exist in inventory: ${missing.map((m) => m.name).join(', ')}`
        });
      }

      //* FIX: never sell more than the stock in MongoDB (stock must not go negative)
      const stockById = new Map(existing.map((p) => [String(p._id), p]));
      const short = normalizedItems.filter(
        (i) => i.product && i.quantity > (Number(stockById.get(String(i.product))?.stock) || 0)
      );
      if (short.length > 0) {
        return res.status(400).json({
          success: false,
          message: `Not enough stock for: ${short
            .map((s) => `${s.name} (available ${Number(stockById.get(String(s.product))?.stock) || 0})`)
            .join(', ')}`
        });
      }
    }

    //* FIX: credit (khata) sale needs a real customer, otherwise the debt is never tracked
    if ((paymentMethod || 'Cash') === 'Credit' && resolvedCustomerName.toLowerCase() === 'walk-in customer') {
      return res.status(400).json({ success: false, message: 'Select a khata customer for a Credit sale.' });
    }

    // 1. Create Main Sale Invoice
    const sale = await Sale.create({
      invoiceId: finalInvoiceId,
      customer: validCustomerId,
      customerName: resolvedCustomerName,
      items: normalizedItems,
      subtotal: Number(subtotal ?? finalGrandTotal),
      discount: Number(discount ?? 0),
      tax: Number(tax ?? 0),
      totalAmount: finalGrandTotal,
      grandTotal: finalGrandTotal,
      paymentMethod: paymentMethod || 'Cash',
      billDate: todayIso,
      createdAtLabel
    });

    // 2. Save Sale Items & Update Product Stock
    const savedItems = [];
    for (const item of normalizedItems) {
      if (item.product) {
        const salesItem = await SalesItem.create({
          sale: sale._id,
          product: item.product,
          quantity: item.quantity,
          price: item.price
        });
        savedItems.push(salesItem);

        const updatedProduct = await Product.findByIdAndUpdate(
          item.product,
          { $inc: { stock: -item.quantity } },
          { new: true }
        );

        if (updatedProduct && updatedProduct.stock <= 5) {
          await LowStockAlert.create({
            product: updatedProduct._id,
            currentStock: updatedProduct.stock,
            threshold: 5,
            status: 'active'
          });
        }
      }
    }

    // 3. Record Payment History (Only if Cash sale or explicit payment > 0)
    const isCredit = (paymentMethod || 'Cash') === 'Credit';
    const paid = amountPaid !== undefined ? Number(amountPaid) : (isCredit ? 0 : finalGrandTotal);
    const todayFormatted = new Date().toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });

    if (paid > 0) {
      await PaymentHistory.create({
        sale: sale._id,
        customer: validCustomerId,
        customerName: resolvedCustomerName,
        amountPaid: paid,
        dateString: todayFormatted
      });
    }

    // 4. Record Customer Ledger Debit if Credit sale
    if (isCredit) {
      const creditDue = finalGrandTotal - paid;
      if (creditDue > 0) {
        await CustomerLedger.create({
          customer: validCustomerId,
          customerName: resolvedCustomerName,
          transactionType: 'Debit',
          date: todayFormatted,
          invoice: finalInvoiceId,
          debit: creditDue,
          credit: 0,
          amount: creditDue,
          sourceInvoiceId: finalInvoiceId
        });
      }
    }

    res.status(201).json({ success: true, sale, items: savedItems });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

exports.getSales = async (req, res) => {
  try {
    const data = await Sale.find().populate('customer', 'name phone').sort({ createdAt: -1 });
    res.status(200).json({ success: true, count: data.length, data });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Delete / Void Sale (Restores stock & removes linked ledger entry)
exports.deleteSale = async (req, res) => {
  try {
    const sale = await Sale.findById(req.params.id);
    if (!sale) return res.status(404).json({ success: false, message: 'Sale not found' });

    if (Array.isArray(sale.items)) {
      for (const item of sale.items) {
        if (item.product) {
          await Product.findByIdAndUpdate(item.product, { $inc: { stock: item.quantity } });
        }
      }
    }

    if (sale.invoiceId) {
      await CustomerLedger.deleteMany({ sourceInvoiceId: sale.invoiceId });
    }
    await SalesItem.deleteMany({ sale: sale._id });
    await PaymentHistory.deleteMany({ sale: sale._id });
    await Sale.findByIdAndDelete(req.params.id);

    res.status(200).json({ success: true, message: 'Sale deleted and stock restored' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Return & Refund (Restocks Product)
exports.addReturnRefund = async (req, res) => {
  try {
    const refund = await ReturnRefund.create(req.body);
    if (req.body.product && req.body.quantity) {
      await Product.findByIdAndUpdate(req.body.product, { $inc: { stock: req.body.quantity } });
    }
    res.status(201).json({ success: true, data: refund });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

exports.getReturnRefunds = async (req, res) => {
  try {
    const returns = await ReturnRefund.find().populate('sale product');
    res.status(200).json({ success: true, count: returns.length, data: returns });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// Warranty Claims
exports.addWarrantyClaim = async (req, res) => {
  try {
    const data = await WarrantyClaim.create(req.body);
    res.status(201).json({ success: true, data });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

exports.getWarrantyClaims = async (req, res) => {
  try {
    const data = await WarrantyClaim.find()
      .populate('customer', 'name phone')
      .populate('product', 'name sku');
    res.status(200).json({ success: true, count: data.length, data });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Customer Ledger
exports.addCustomerLedger = async (req, res) => {
  try {
    const data = await CustomerLedger.create(req.body);
    res.status(201).json({ success: true, data });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

exports.getCustomerLedgers = async (req, res) => {
  try {
    const data = await CustomerLedger.find().populate('customer', 'name phone').sort({ createdAt: 1 });
    res.status(200).json({ success: true, count: data.length, data });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Khata Receive Payment (Creates Credit Ledger Entry + PaymentHistory for Dashboard Credit Recovered)
exports.addPaymentHistory = async (req, res) => {
  try {
    //* CHANGES APPLIED HERE: Support both (amountPaid, dateString) and (amount, dateLabel) payload keys
    const { customer, customerName, amountPaid, amount, dateString, dateLabel } = req.body;
    const paid = Number(amountPaid ?? amount) || 0;
    const formattedDate =
      dateString ||
      dateLabel ||
      new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    const validCustomerId = typeof customer === 'string' && customer.length === 24 ? customer : undefined;

    const payment = await PaymentHistory.create({
      customer: validCustomerId,
      customerName: customerName || 'Customer',
      amountPaid: paid,
      dateString: formattedDate
    });

    const ledger = await CustomerLedger.create({
      customer: validCustomerId,
      customerName: customerName || 'Customer',
      transactionType: 'Credit',
      date: formattedDate,
      invoice: 'Payment',
      debit: 0,
      credit: paid,
      amount: paid
    });

    res.status(201).json({ success: true, payment, ledger });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

exports.getPaymentHistories = async (req, res) => {
  try {
    const data = await PaymentHistory.find().populate('customer', 'name phone').sort({ createdAt: -1 });
    res.status(200).json({ success: true, count: data.length, data });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};