const express = require('express');
const router = express.Router();
const inv = require('../controllers/inventoryController');

router.route('/categories').post(inv.addCategory).get(inv.getCategories);
router.route('/bike-models').post(inv.addBikeModel);
router.route('/products').post(inv.addProduct).get(inv.getProducts);

// * UPDATION MADE HERE

router.route('/products/:id').put(inv.updateProduct).delete(inv.deleteProduct);
router.route('/barcodes').post(inv.addBarcode);
router.route('/discounts').post(inv.addDiscount);
router.route('/alerts').post(inv.addLowStockAlert).get(inv.getLowStockAlerts);

module.exports = router;