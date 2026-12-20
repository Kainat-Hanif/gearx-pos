const express = require('express');
const router = express.Router();
const purchases = require('../controllers/purchaseController');

router.route('/orders').post(purchases.addPurchaseOrder).get(purchases.getPurchaseOrders);
router.route('/payments').post(purchases.addSupplierPayment).get(purchases.getSupplierPayments);
router.route('/expenses').post(purchases.addExpense).get(purchases.getExpenses);

// * ADDED
router.route('/expenses/:id').put(purchases.updateExpense).delete(purchases.deleteExpense);

module.exports = router;