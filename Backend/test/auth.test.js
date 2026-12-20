// Integration tests: Login API + JWT + MongoDB (users and roles)
const request = require('supertest');
const app = require('../app');
const db = require('./db');
const { seedDefaultAuthAccounts } = require('../controllers/setupController');

beforeAll(async () => {
  await db.connect();
  await seedDefaultAuthAccounts(); // creates admin/admin123 and cashier/cashier123 in the test database
});
afterAll(async () => {
  await db.close();
});

describe('POST /api/auth/login', () => {
  test('IT-01: Admin logs in with valid credentials and gets a token', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ username: 'admin', password: 'admin123', role: 'Admin' });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.token).toBeDefined();
    expect(res.body.user.role).toBe('Admin');
  });

  test('IT-02: Wrong password is rejected with 401', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ username: 'admin', password: 'wrongPass1', role: 'Admin' });

    expect(res.status).toBe(401);
    expect(res.body.message).toBe('Invalid username or password');
  });

  test('IT-03: Missing username or password returns 400', async () => {
    const res = await request(app).post('/api/auth/login').send({ username: 'admin' });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  test('IT-04: Cashier account cannot log in through the Admin portal (403)', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ username: 'cashier', password: 'cashier123', role: 'Admin' });

    expect(res.status).toBe(403);
  });
});

describe('GET /api/auth/me', () => {
  test('IT-05: Valid token returns the logged-in user', async () => {
    const login = await request(app)
      .post('/api/auth/login')
      .send({ username: 'cashier', password: 'cashier123', role: 'Cashier' });

    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${login.body.token}`);

    expect(res.status).toBe(200);
    expect(res.body.user.name).toBe('cashier');
    expect(res.body.user.role).toBe('Cashier');
  });

  test('IT-06: Request without a token is rejected with 401', async () => {
    const res = await request(app).get('/api/auth/me');

    expect(res.status).toBe(401);
  });
});