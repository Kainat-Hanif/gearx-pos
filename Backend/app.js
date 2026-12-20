const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const YAML = require('yaml');
const swaggerUi = require('swagger-ui-express');

const app = express();

// Middlewares
app.use(cors());
app.use(express.json());

// Swagger UI (API documentation) at http://localhost:5000/api-docs
const swaggerDocument = YAML.parse(fs.readFileSync(path.join(__dirname, 'swagger.yaml'), 'utf8'));
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument));

// Health Check Route
app.get('/', (req, res) => {
  res.send('GearX POS API Server is Running...');
});

// Routes Mounted
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/setup', require('./routes/setupRoutes'));
app.use('/api/inventory', require('./routes/inventoryRoutes'));
app.use('/api/purchases', require('./routes/purchaseRoutes'));
app.use('/api/sales', require('./routes/salesRoutes'));
app.use('/api/operations', require('./routes/operationRoutes'));
app.use('/api/logs', require('./routes/logRoutes'));

// app is exported (without listen) so that Supertest can use it in the tests
module.exports = app;