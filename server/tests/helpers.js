const request = require('supertest');
const createApp = require('../src/app');

const testConfig = {
  port: 0,
  jwtSecret: 'test-secret-that-is-long-enough-for-hs256',
  jwtExpiresIn: '1h',
  clientOrigin: 'http://localhost:5173',
  isProduction: false,
  authRateLimit: 1000, // effectively off; the rate-limit test sets its own
};

const makeApp = (overrides = {}) => createApp({ ...testConfig, ...overrides });

let counter = 0;

/** Registers a fresh user and returns { token, user, auth } for requests. */
async function registerUser(app, overrides = {}) {
  counter += 1;
  const body = {
    name: `User ${counter}`,
    email: `user${counter}@example.com`,
    password: 'password1',
    ...overrides,
  };
  const res = await request(app).post('/api/auth/register').send(body).expect(201);
  const { token, user } = res.body.data;
  return { token, user, password: body.password, auth: { Authorization: `Bearer ${token}` } };
}

const fieldsOf = (res) => (res.body.error?.details || []).map((d) => d.field);

module.exports = { testConfig, makeApp, registerUser, fieldsOf };
