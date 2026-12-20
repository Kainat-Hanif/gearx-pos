const express = require('express');
const router = express.Router();
const sales = require('../controllers/salesController');

router.route('/').post(sales.createSale).get(sales.getSales);
// * ADDED
router.route('/:id').delete(sales.deleteSale);
router.route('/warranty').post(sales.addWarrantyClaim).get(sales.getWarrantyClaims);
router.route('/ledger').post(sales.addCustomerLedger).get(sales.getCustomerLedgers);
// * ADDED
router.route('/payments').post(sales.addPaymentHistory).get(sales.getPaymentHistories);
router.route('/returns').post(sales.addReturnRefund).get(sales.getReturnRefunds);

module.exports = router;