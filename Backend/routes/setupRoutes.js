const express = require('express');
const router = express.Router();
const setup = require('../controllers/setupController');

router.route('/roles').post(setup.addRole).get(setup.getRoles);
router.route('/users').post(setup.addUser).get(setup.getUsers);
router.route('/store-settings').post(setup.addStoreSetting).get(setup.getStoreSettings);
router.route('/supplies').post(setup.addSupply).get(setup.getSupplies);
router.route('/customers').post(setup.addCustomer).get(setup.getCustomers);
//* FIX (Customer delete)
router.route('/customers/:id').delete(setup.deleteCustomer);
router.route('/taxes').post(setup.addTax).get(setup.getTaxes);

module.exports = router;