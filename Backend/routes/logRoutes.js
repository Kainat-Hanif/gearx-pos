const express = require('express');
const router = express.Router();
const logs = require('../controllers/logController');

router.route('/activity').post(logs.addActivityLog).get(logs.getActivityLogs);
router.route('/audit').post(logs.addAuditLog).get(logs.getAuditLogs);
router.route('/backups').post(logs.addBackupLog).get(logs.getBackupLogs);
router.route('/errors').post(logs.addSystemError).get(logs.getSystemErrors);
router.route('/tax-reports').post(logs.addTaxReport).get(logs.getTaxReports);

module.exports = router;