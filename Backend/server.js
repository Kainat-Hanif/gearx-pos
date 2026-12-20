require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
//* CHANGES APPLIED HERE: Imported seedDefaultAuthAccounts from setupController.js
const { seedDefaultAuthAccounts } = require('./controllers/setupController');

const app = express();

// Middlewares
app.use(cors());
app.use(express.json());

// MongoDB Atlas Connection
mongoose.connect(process.env.MONGO_URI)
  .then(async () => {
    console.log('✅ MongoDB Atlas Connected: GearX_POS');
    //* CHANGES APPLIED HERE: Seed default Admin & Cashier accounts in MongoDB on startup
    await seedDefaultAuthAccounts();
  })
  .catch((err) => console.error('❌ DB Connection Error:', err.message));

// Health Check Route
app.get('/', (req, res) => {
  res.send('GearX POS API Server is Running...');
});

// Routes Mounted
//* CHANGES APPLIED HERE: Mounted /api/auth route
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/setup', require('./routes/setupRoutes'));
app.use('/api/inventory', require('./routes/inventoryRoutes'));
app.use('/api/purchases', require('./routes/purchaseRoutes'));
app.use('/api/sales', require('./routes/salesRoutes'));
app.use('/api/operations', require('./routes/operationRoutes'));
app.use('/api/logs', require('./routes/logRoutes'));

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));