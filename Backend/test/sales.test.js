// Integration tests: POS Sale API + MongoDB (sales, products stock, payments, low stock alerts)
const request = require('supertest');
const app = require('../app');
const db = require('./db');
const Product = require('../models/Inventory/Products');
const Sale = require('../models/Sales/Sale');
const PaymentHistory = require('../models/Sales/PaymentHistory');
const LowStockAlert = require('../models/Inventory/LowStockAlert');

beforeAll(async () => {
  await db.connect();
});
afterEach(async () => {
  await db.clear();
});
afterAll(async () => {
  await db.close();
});

async function makeProduct(stock) {
  return Product.create({ name: 'Chain Sprocket Kit YBR125', sku: 'CHN-T1', cost: 3200, price: 4100, stock });
}

function saleBody(product, quantity, extra = {}) {
  const subtotal = product.price * quantity;
  const tax = Math.round(subtotal * 0.18);
  return {
    customerName: 'Walk-in Customer',
    paymentMethod: 'Cash',
    subtotal,
    tax,
    grandTotal: subtotal + tax,
    items: [{ product: String(product._id), name: product.name, cost: product.cost, price: product.price, quantity }],
    ...extra,
  };
}

describe('POST /api/sales', () => {
  test('IT-13: Cash sale is saved and the product stock is reduced', async () => {
    const product = await makeProduct(10);

    const res = await request(app).post('/api/sales').send(saleBody(product, 3));

    expect(res.status).toBe(201);
    expect(await Sale.countDocuments()).toBe(1);
    const after = await Product.findById(product._id);
    expect(after.stock).toBe(7);
  });

  test('IT-14: Cash sale records the payment', async () => {
    const product = await makeProduct(10);

    await request(app).post('/api/sales').send(saleBody(product, 1));

    const payment = await PaymentHistory.findOne();
    expect(payment.amountPaid).toBe(4838); // 4100 + 18% GST (738)
  });

  test('IT-15: Selling more than the available stock is blocked', async () => {
    const product = await makeProduct(2);

    const res = await request(app).post('/api/sales').send(saleBody(product, 5));

    expect(res.status).toBe(400);
    expect(res.body.message).toContain('Not enough stock');
    expect((await Product.findById(product._id)).stock).toBe(2);
  });

  test('IT-16: Credit (khata) sale for a walk-in customer is rejected', async () => {
    const product = await makeProduct(10);

    const res = await request(app)
      .post('/api/sales')
      .send(saleBody(product, 1, { paymentMethod: 'Credit' }));

    expect(res.status).toBe(400);
    expect(await Sale.countDocuments()).toBe(0);
  });

  test('IT-17: Low stock alert is created when stock falls to 5 or below', async () => {
    const product = await makeProduct(6);

    await request(app).post('/api/sales').send(saleBody(product, 2));

    const alert = await LowStockAlert.findOne({ product: product._id });
    expect(alert).not.toBeNull();
    expect(alert.currentStock).toBe(4);
  });
});