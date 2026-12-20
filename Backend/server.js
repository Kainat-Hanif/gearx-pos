require('dotenv').config();
const mongoose = require('mongoose');
const app = require('./app');
const { seedDefaultAuthAccounts } = require('./controllers/setupController');

// MongoDB Atlas Connection
mongoose.connect(process.env.MONGO_URI)
  .then(async () => {
    console.log('✅ MongoDB Atlas Connected: GearX_POS');
    // Seed default Admin & Cashier accounts in MongoDB on startup
    await seedDefaultAuthAccounts();
  })
  .catch((err) => console.error('❌ DB Connection Error:', err.message));

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));