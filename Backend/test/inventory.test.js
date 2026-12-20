// Integration tests: Inventory API + MongoDB (products collection)
const request = require('supertest');
const app = require('../app');
const db = require('./db');
const Product = require('../models/Inventory/Products');

beforeAll(async () => {
  await db.connect();
});
afterEach(async () => {
  await db.clear();
});
afterAll(async () => {
  await db.close();
});

const samplePart = {
  name: 'Brake Shoe CD70',
  sku: 'BRK-TEST-01',
  cost: 300,
  price: 450,
  stock: 20,
  category: 'Brakes',
};

describe('Inventory products API', () => {
  test('IT-07: Adding a product saves it in MongoDB', async () => {
    const res = await request(app).post('/api/inventory/products').send(samplePart);

    expect(res.status).toBe(201);
    const saved = await Product.findById(res.body.data._id);
    expect(saved).not.toBeNull();
    expect(saved.name).toBe('Brake Shoe CD70');
    expect(saved.categoryName).toBe('Brakes');
  });

  test('IT-08: Added product appears in the product list', async () => {
    await request(app).post('/api/inventory/products').send(samplePart);

    const res = await request(app).get('/api/inventory/products');

    expect(res.status).toBe(200);
    expect(res.body.count).toBe(1);
    expect(res.body.data[0].sku).toBe('BRK-TEST-01');
  });

  test('IT-09: Updating the price changes it in MongoDB', async () => {
    const created = await request(app).post('/api/inventory/products').send(samplePart);
    const id = created.body.data._id;

    const res = await request(app).put(`/api/inventory/products/${id}`).send({ price: 500 });

    expect(res.status).toBe(200);
    const updated = await Product.findById(id);
    expect(updated.price).toBe(500);
  });

  test('IT-10: Deleting a product removes it from MongoDB', async () => {
    const created = await request(app).post('/api/inventory/products').send(samplePart);
    const id = created.body.data._id;

    const res = await request(app).delete(`/api/inventory/products/${id}`);

    expect(res.status).toBe(200);
    expect(await Product.findById(id)).toBeNull();
  });

  test('IT-11: Deleting a product that does not exist returns 404', async () => {
    const res = await request(app).delete('/api/inventory/products/64b000000000000000000000');

    expect(res.status).toBe(404);
  });

  test('IT-12: Product without a name is rejected with 400', async () => {
    const res = await request(app)
      .post('/api/inventory/products')
      .send({ sku: 'NO-NAME', price: 100 });

    expect(res.status).toBe(400);
    expect(await Product.countDocuments()).toBe(0);
  });
});