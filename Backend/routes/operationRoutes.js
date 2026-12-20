const express = require('express');
const router = express.Router();
const operations = require('../controllers/operationController');

router.route('/sessions').post(operations.addSession).get(operations.getSessions);
router.patch('/sessions/:id/close', operations.closeSession);

router.route('/inventory-logs').post(operations.addInventoryLog).get(operations.getInventoryLogs);

router.route('/notifications').post(operations.addNotification).get(operations.getNotifications);
router.patch('/notifications/:id/read', operations.markNotificationRead);

router.route('/handovers').post(operations.addShiftHandover).get(operations.getShiftHandovers);

module.exports = router;