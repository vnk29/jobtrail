const request = require('supertest');
const jwt = require('jsonwebtoken');
const User = require('../src/models/User');
const { makeApp, registerUser, testConfig, fieldsOf } = require('./helpers');

const app = makeApp();

describe('POST /api/auth/register', () => {
  const valid = { name: 'Asha', email: 'Asha@Example.com', password: 'secret123' };

  it('creates a user, returns a token and never exposes the password', async () => {
    const res = await request(app).post('/api/auth/register').send(valid).expect(201);

    expect(res.body.data.user).toMatchObject({ name: 'Asha', email: 'asha@example.com' });
    expect(res.body.data.user.password).toBeUndefined();
    expect(typeof res.body.data.token).toBe('string');

    const stored = await User.findOne({ email: 'asha@example.com' }).select('+password');
    expect(stored.password).not.toBe('secret123'); // hashed
    expect(stored.password).toMatch(/^\$2[aby]\$/); // bcrypt hash format
  });

  it('rejects a duplicate email (case-insensitive) with 409', async () => {
    await request(app).post('/api/auth/register').send(valid).expect(201);
    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...valid, email: 'ASHA@example.com' })
      .expect(409);
    expect(fieldsOf(res)).toContain('email');
  });

  it('validates name, email and password strength', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: ' ', email: 'not-an-email', password: 'short' })
      .expect(400);
    expect(fieldsOf(res)).toEqual(expect.arrayContaining(['name', 'email', 'password']));
  });

  it('requires a password with a letter and a number', async () => {
    const onlyLetters = await request(app).post('/api/auth/register').send({ ...valid, password: 'abcdefghij' }).expect(400);
    expect(onlyLetters.body.error.details[0].message).toMatch(/number/);
    const onlyDigits = await request(app).post('/api/auth/register').send({ ...valid, password: '1234567890' }).expect(400);
    expect(onlyDigits.body.error.details[0].message).toMatch(/letter/);
  });

  it('rejects non-string inputs (e.g. NoSQL operator objects)', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'X', email: { $gt: '' }, password: 'secret123' })
      .expect(400);
    expect(fieldsOf(res)).toContain('email');
  });

  // Byte-length validation (bcrypt truncates at 72 bytes, not 72 characters).
  it('rejects a password exceeding 72 bytes (50 repeated "é" = 100 bytes)', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'ByteTest',
      email: 'bytetest@example.com',
      password: 'é'.repeat(50), // 50 × 2 bytes = 100 bytes > 72
    }).expect(400);
    expect(res.body.error.details).toContainEqual(
      expect.objectContaining({ field: 'password', message: 'Password must be at most 72 bytes' })
    );
  });

  it('accepts a 72-byte password (e.g. 71 "a" chars + "1" = 72 bytes)', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'ByteAccept',
      email: 'byteaccept@example.com',
      password: 'a'.repeat(71) + '1', // exactly 72 bytes, contains a letter and a number
    }).expect(201);
  });

  it('rejects a 73-byte password', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'ByteReject',
      email: 'bytereject@example.com',
      password: 'a'.repeat(72) + '1', // 73 bytes > 72
    }).expect(400);
    expect(res.body.error.details).toContainEqual(
      expect.objectContaining({ field: 'password', message: 'Password must be at most 72 bytes' })
    );
  });
});

describe('POST /api/auth/login', () => {
  it('logs in with correct credentials (email is case-insensitive)', async () => {
    const { user, password } = await registerUser(app);
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: user.email.toUpperCase(), password })
      .expect(200);
    expect(res.body.data.user.id).toBe(user.id);
    expect(res.body.data.token).toBeDefined();
  });

  it('returns the same 401 message for wrong password and unknown email', async () => {
    const { user } = await registerUser(app);
    const wrongPw = await request(app).post('/api/auth/login').send({ email: user.email, password: 'wrong1234' }).expect(401);
    const noUser = await request(app).post('/api/auth/login').send({ email: 'nobody@example.com', password: 'wrong1234' }).expect(401);
    expect(wrongPw.body.error.message).toBe('Invalid email or password');
    expect(noUser.body.error.message).toBe(wrongPw.body.error.message);
  });

  it('rejects a NoSQL injection attempt in the password field', async () => {
    const { user } = await registerUser(app);
    await request(app).post('/api/auth/login').send({ email: user.email, password: { $ne: null } }).expect(400);
  });

  it('validates missing fields', async () => {
    const res = await request(app).post('/api/auth/login').send({}).expect(400);
    expect(fieldsOf(res)).toEqual(expect.arrayContaining(['email', 'password']));
  });
});

describe('GET /api/auth/me and token handling', () => {
  it('returns the current user for a valid token', async () => {
    const { user, auth } = await registerUser(app);
    const res = await request(app).get('/api/auth/me').set(auth).expect(200);
    expect(res.body.data.user).toMatchObject({ id: user.id, email: user.email });
  });

  it('rejects a missing, malformed, tampered or expired token with 401', async () => {
    const { user, token } = await registerUser(app);

    await request(app).get('/api/auth/me').expect(401);
    await request(app).get('/api/auth/me').set('Authorization', token).expect(401); // no "Bearer"
    await request(app).get('/api/auth/me').set('Authorization', 'Bearer garbage').expect(401);

    const forged = jwt.sign({ sub: user.id }, 'some-other-secret');
    await request(app).get('/api/auth/me').set('Authorization', `Bearer ${forged}`).expect(401);

    const expired = jwt.sign({ sub: user.id }, testConfig.jwtSecret, { expiresIn: -10 });
    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${expired}`).expect(401);
    expect(res.body.error.message).toMatch(/expired or invalid/);
  });

  it('rejects a valid token whose user was deleted', async () => {
    const { user, auth } = await registerUser(app);
    await User.findByIdAndDelete(user.id);
    const res = await request(app).get('/api/auth/me').set(auth).expect(401);
    expect(res.body.error.message).toMatch(/no longer exists/);
  });
});

describe('rate limiting', () => {
  it('blocks repeated login attempts with 429', async () => {
    const limited = makeApp({ authRateLimit: 3 });
    const body = { email: 'x@example.com', password: 'whatever1' };
    for (let i = 0; i < 3; i += 1) {
      await request(limited).post('/api/auth/login').send(body).expect(401);
    }
    const res = await request(limited).post('/api/auth/login').send(body).expect(429);
    expect(res.body.error.message).toMatch(/Too many attempts/);
  });
});