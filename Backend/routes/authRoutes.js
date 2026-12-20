//* CHANGES APPLIED HERE: Created authRoutes.js importing login, getMe & protect from setupController.js
const express = require('express');
const router = express.Router();
const { login, getMe, protect } = require('../controllers/setupController');

router.post('/login', login);
router.get('/me', protect, getMe);

module.exports = router;