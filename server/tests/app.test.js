const request = require('supertest');
const loadConfig = require('../src/config/env');
const { toCsvCell } = require('../src/utils/csv');
const { makeApp } = require('./helpers');

const app = makeApp();

describe('general API behaviour', () => {
  it('reports health and DB state', async () => {
    const res = await request(app).get('/api/health').expect(200);
    expect(res.body).toEqual({ status: 'ok', db: 'connected' });
  });

  it('returns JSON 404 for unknown API routes', async () => {
    const res = await request(app).get('/api/nope').expect(404);
    expect(res.body.error.message).toBe('Route not found: GET /api/nope');
  });

  it('sets security headers and hides the framework', async () => {
    const res = await request(app).get('/api/health');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['content-security-policy']).toBeDefined();
  });

  it('allows CORS only from the configured client origin', async () => {
    const ok = await request(app).get('/api/health').set('Origin', 'http://localhost:5173');
    expect(ok.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    const other = await request(app).get('/api/health').set('Origin', 'https://evil.example');
    expect(other.headers['access-control-allow-origin']).not.toBe('https://evil.example');
  });
});

describe('config loading', () => {
  const saved = { ...process.env };
  afterEach(() => { process.env = { ...saved }; });

  it('fails fast when required variables are missing', () => {
    delete process.env.MONGODB_URI;
    delete process.env.JWT_SECRET;
    expect(() => loadConfig()).toThrow(/MONGODB_URI, JWT_SECRET/);
  });

  it('requires a long JWT secret in production', () => {
    Object.assign(process.env, { MONGODB_URI: 'mongodb://x', JWT_SECRET: 'short', NODE_ENV: 'production' });
    expect(() => loadConfig()).toThrow(/at least 32 characters/);
  });

  it('applies defaults', () => {
    Object.assign(process.env, { MONGODB_URI: 'mongodb://x', JWT_SECRET: 'abc', NODE_ENV: 'test' });
    delete process.env.PORT;
    expect(loadConfig()).toMatchObject({ port: 5000, jwtExpiresIn: '7d', isProduction: false });
  });
});

describe('CSV cell encoding', () => {
  it.each([
    [null, ''],
    [undefined, ''],
    [42, '42'],
    ['plain', 'plain'],
    ['a,b', '"a,b"'],
    ['say "hi"', '"say ""hi"""'],
    ['=1+1', "'=1+1"],
    ['+91 98765', "'+91 98765"],
    ['-5', "'-5"],
    ['@SUM(A1)', "'@SUM(A1)"],
    [new Date('2026-03-04T10:00:00Z'), '2026-03-04'],
  ])('encodes %o as %o', (input, expected) => {
    expect(toCsvCell(input)).toBe(expected);
  });
});
