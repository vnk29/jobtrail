const request = require('supertest');
const mongoose = require('mongoose');
const { Application } = require('../src/models/Application');
const { makeApp, registerUser, fieldsOf } = require('./helpers');

const app = makeApp();
const api = '/api/applications';
const valid = { company: 'Acme', role: 'Intern', status: 'applied', location: 'Remote' };

let auth;
let userId;
beforeEach(async () => {
  ({ auth, user: { id: userId } } = await registerUser(app));
});

describe('authentication', () => {
  it('requires a token on every application endpoint', async () => {
    const id = new mongoose.Types.ObjectId();
    await request(app).get(api).expect(401);
    await request(app).post(api).send(valid).expect(401);
    await request(app).get(`${api}/stats`).expect(401);
    await request(app).get(`${api}/export`).expect(401);
    await request(app).get(`${api}/${id}`).expect(401);
    await request(app).patch(`${api}/${id}`).send({ status: 'offer' }).expect(401);
    await request(app).delete(`${api}/${id}`).expect(401);
  });
});

describe('POST /api/applications', () => {
  it('creates an application owned by the current user', async () => {
    const res = await request(app).post(api).set(auth).send(valid).expect(201);

    expect(res.body.data).toMatchObject(valid);
    expect(res.body.data.id).toBeDefined();
    expect(res.body.data._id).toBeUndefined();
    expect(res.body.data.user).toBeUndefined(); // owner id not leaked

    const inDb = await Application.findById(res.body.data.id);
    expect(inDb.company).toBe('Acme');
    expect(inDb.user.toString()).toBe(userId);
  });

  it('applies defaults and starts the status history', async () => {
    const res = await request(app).post(api).set(auth).send({ company: 'A', role: 'B' }).expect(201);
    expect(res.body.data).toMatchObject({ status: 'applied', salary: null, followUpDate: null, jobUrl: '', notes: '' });
    expect(res.body.data.statusHistory).toHaveLength(1);
    expect(res.body.data.statusHistory[0].status).toBe('applied');
  });

  it('trims text fields', async () => {
    const res = await request(app).post(api).set(auth).send({ company: '  Acme  ', role: ' Dev ' }).expect(201);
    expect(res.body.data).toMatchObject({ company: 'Acme', role: 'Dev' });
  });

  it('accepts all optional fields', async () => {
    const full = {
      ...valid,
      jobUrl: 'https://example.com/job/1',
      salary: 25000,
      appliedDate: '2026-01-15',
      followUpDate: '2026-02-01',
      notes: 'Call recruiter',
    };
    const res = await request(app).post(api).set(auth).send(full).expect(201);
    expect(res.body.data).toMatchObject({ jobUrl: full.jobUrl, salary: 25000, notes: 'Call recruiter' });
    expect(res.body.data.appliedDate).toBe('2026-01-15T00:00:00.000Z');
    expect(res.body.data.followUpDate).toBe('2026-02-01T00:00:00.000Z');
  });

  it('rejects missing required fields with field-level errors and saves nothing', async () => {
    const res = await request(app).post(api).set(auth).send({}).expect(400);
    expect(fieldsOf(res)).toEqual(expect.arrayContaining(['company', 'role']));
    expect(await Application.countDocuments()).toBe(0);
  });

  it.each([
    ['status', { status: 'ghosted' }],
    ['jobUrl', { jobUrl: 'not a url' }],
    ['jobUrl', { jobUrl: 'javascript:alert(1)' }],
    ['jobUrl', { jobUrl: 'ftp://example.com/file' }],
    ['salary', { salary: -5 }],
    ['salary', { salary: 'abc' }],
    ['salary', { salary: true }],
    ['appliedDate', { appliedDate: 'yesterday' }],
    ['followUpDate', { followUpDate: 'soon' }],
    ['company', { company: 'x'.repeat(101) }],
    ['company', { company: 123 }],
    ['notes', { notes: 'x'.repeat(2001) }],
  ])('rejects invalid %s (%o)', async (field, override) => {
    const res = await request(app).post(api).set(auth).send({ ...valid, ...override }).expect(400);
    expect(fieldsOf(res)).toContain(field);
  });

  it('ignores fields that are not part of the API (mass assignment)', async () => {
    const other = new mongoose.Types.ObjectId().toString();
    const res = await request(app)
      .post(api)
      .set(auth)
      .send({ ...valid, isAdmin: true, user: other, statusHistory: [{ status: 'offer' }] })
      .expect(201);
    const inDb = await Application.findById(res.body.data.id).lean();
    expect(inDb.isAdmin).toBeUndefined();
    expect(inDb.user.toString()).toBe(userId);
    expect(inDb.statusHistory).toHaveLength(1);
  });

  it('returns 400 for malformed JSON and 413 for an oversized body', async () => {
    const bad = await request(app).post(api).set(auth).set('Content-Type', 'application/json').send('{"company": ').expect(400);
    expect(bad.body.error.message).toMatch(/not valid JSON/);

    const big = await request(app).post(api).set(auth).send({ ...valid, notes: 'x'.repeat(200 * 1024) }).expect(413);
    expect(big.body.error.message).toMatch(/too large/);
  });
});

describe('GET /api/applications', () => {
  beforeEach(async () => {
    await Application.create([
      { user: userId, company: 'Acme', role: 'Frontend Intern', status: 'applied', location: 'Pune', appliedDate: '2026-01-01' },
      { user: userId, company: 'Globex', role: 'Backend Intern', status: 'interviewing', location: 'Remote', appliedDate: '2026-02-01' },
      { user: userId, company: 'Initech', role: 'Frontend Dev', status: 'rejected', location: 'Delhi', appliedDate: '2026-03-01' },
    ]);
  });

  it('lists the user\'s applications, newest first by default', async () => {
    const res = await request(app).get(api).set(auth).expect(200);
    expect(res.body.data.map((a) => a.company)).toEqual(['Initech', 'Globex', 'Acme']);
    expect(res.body.pagination).toEqual({ page: 1, limit: 20, total: 3, totalPages: 1 });
  });

  it('filters by status', async () => {
    const res = await request(app).get(`${api}?status=interviewing`).set(auth).expect(200);
    expect(res.body.data.map((a) => a.company)).toEqual(['Globex']);
  });

  it('searches company, role and location case-insensitively', async () => {
    const byRole = await request(app).get(`${api}?search=FRONTEND`).set(auth).expect(200);
    expect(byRole.body.data.map((a) => a.company).sort()).toEqual(['Acme', 'Initech']);

    const byLocation = await request(app).get(`${api}?search=remote`).set(auth).expect(200);
    expect(byLocation.body.data.map((a) => a.company)).toEqual(['Globex']);
  });

  it('combines status filter and search', async () => {
    const res = await request(app).get(`${api}?status=rejected&search=frontend`).set(auth).expect(200);
    expect(res.body.data.map((a) => a.company)).toEqual(['Initech']);
  });

  it('treats regex characters in search as plain text', async () => {
    const res = await request(app).get(`${api}?search=.*`).set(auth).expect(200);
    expect(res.body.data).toHaveLength(0);
  });

  it('paginates results', async () => {
    const res = await request(app).get(`${api}?limit=2&page=2`).set(auth).expect(200);
    expect(res.body.data.map((a) => a.company)).toEqual(['Acme']);
    expect(res.body.pagination).toEqual({ page: 2, limit: 2, total: 3, totalPages: 2 });
  });

  it('returns an empty page past the end', async () => {
    const res = await request(app).get(`${api}?page=5`).set(auth).expect(200);
    expect(res.body.data).toEqual([]);
    expect(res.body.pagination.total).toBe(3);
  });

  it.each([
    ['company', ['Acme', 'Globex', 'Initech']],
    ['-company', ['Initech', 'Globex', 'Acme']],
    ['appliedDate', ['Acme', 'Globex', 'Initech']],
  ])('sorts by %s', async (sort, expected) => {
    const res = await request(app).get(`${api}?sort=${sort}`).set(auth).expect(200);
    expect(res.body.data.map((a) => a.company)).toEqual(expected);
  });

  it.each(['status=nope', 'limit=1000', 'limit=0', 'page=0', 'page=abc', 'sort=password'])(
    'rejects invalid query %s',
    async (qs) => {
      await request(app).get(`${api}?${qs}`).set(auth).expect(400);
    }
  );
});

describe('GET/PATCH/DELETE /api/applications/:id', () => {
  let id;
  beforeEach(async () => {
    id = (await Application.create({ ...valid, user: userId })).id;
  });

  it('gets a single application', async () => {
    const res = await request(app).get(`${api}/${id}`).set(auth).expect(200);
    expect(res.body.data).toMatchObject({ id, company: 'Acme' });
  });

  it('returns 404 for an id that does not exist', async () => {
    const missing = new mongoose.Types.ObjectId().toString();
    await request(app).get(`${api}/${missing}`).set(auth).expect(404);
    await request(app).patch(`${api}/${missing}`).set(auth).send({ status: 'offer' }).expect(404);
    await request(app).delete(`${api}/${missing}`).set(auth).expect(404);
  });

  it('returns 400 for a malformed id', async () => {
    const res = await request(app).get(`${api}/123`).set(auth).expect(400);
    expect(fieldsOf(res)).toEqual(['id']);
  });

  it('partially updates an application', async () => {
    const res = await request(app).patch(`${api}/${id}`).set(auth).send({ notes: 'Updated' }).expect(200);
    expect(res.body.data).toMatchObject({ notes: 'Updated', company: 'Acme', status: 'applied' });
    expect((await Application.findById(id)).notes).toBe('Updated');
  });

  it('records each status change in the history, but not other edits', async () => {
    await request(app).patch(`${api}/${id}`).set(auth).send({ status: 'interviewing' }).expect(200);
    await request(app).patch(`${api}/${id}`).set(auth).send({ notes: 'no status change' }).expect(200);
    await request(app).patch(`${api}/${id}`).set(auth).send({ status: 'interviewing' }).expect(200); // same status
    const res = await request(app).patch(`${api}/${id}`).set(auth).send({ status: 'offer' }).expect(200);

    expect(res.body.data.statusHistory.map((h) => h.status)).toEqual(['applied', 'interviewing', 'offer']);
  });

  it('clears optional fields when sent as null / empty', async () => {
    await Application.findByIdAndUpdate(id, { salary: 1000, jobUrl: 'https://example.com/job', followUpDate: new Date() });
    const res = await request(app)
      .patch(`${api}/${id}`)
      .set(auth)
      .send({ salary: null, jobUrl: '', followUpDate: null, notes: '' })
      .expect(200);
    expect(res.body.data).toMatchObject({ salary: null, jobUrl: '', followUpDate: null, notes: '' });
  });

  it('rejects an update that blanks a required field', async () => {
    await request(app).patch(`${api}/${id}`).set(auth).send({ company: '   ' }).expect(400);
    expect((await Application.findById(id)).company).toBe('Acme');
  });

  it('rejects an update with no valid fields', async () => {
    const res = await request(app).patch(`${api}/${id}`).set(auth).send({ foo: 'bar' }).expect(400);
    expect(res.body.error.message).toBe('No valid fields to update');
  });

  it('deletes an application', async () => {
    await request(app).delete(`${api}/${id}`).set(auth).expect(204);
    expect(await Application.findById(id)).toBeNull();
    await request(app).get(`${api}/${id}`).set(auth).expect(404);
  });
});

describe('data isolation between users', () => {
  it('never lets one user see, change or delete another user\'s data', async () => {
    const mine = await request(app).post(api).set(auth).send(valid).expect(201);
    const other = await registerUser(app);
    const id = mine.body.data.id;

    // Not visible in the other user's list, stats or export
    const list = await request(app).get(api).set(other.auth).expect(200);
    expect(list.body.data).toEqual([]);
    const stats = await request(app).get(`${api}/stats`).set(other.auth).expect(200);
    expect(stats.body.data.total).toBe(0);
    const csv = await request(app).get(`${api}/export`).set(other.auth).expect(200);
    expect(csv.text).not.toContain('Acme');

    // Direct access by id looks like "not found"
    await request(app).get(`${api}/${id}`).set(other.auth).expect(404);
    await request(app).patch(`${api}/${id}`).set(other.auth).send({ status: 'rejected' }).expect(404);
    await request(app).delete(`${api}/${id}`).set(other.auth).expect(404);

    // Original is untouched
    const inDb = await Application.findById(id);
    expect(inDb.status).toBe('applied');
  });
});
