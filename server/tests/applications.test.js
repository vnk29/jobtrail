const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const createApp = require('../src/app');
const { Application } = require('../src/models/Application');

let mongo;
const app = createApp();
const api = '/api/applications';

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
});

afterEach(async () => {
  await Application.deleteMany({});
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});

const valid = { company: 'Acme', role: 'Intern', status: 'applied', location: 'Remote' };

describe('POST /api/applications', () => {
  it('creates an application and stores it in the database', async () => {
    const res = await request(app).post(api).send(valid).expect(201);

    expect(res.body.data).toMatchObject(valid);
    expect(res.body.data.id).toBeDefined();
    expect(res.body.data._id).toBeUndefined();

    const inDb = await Application.findById(res.body.data.id);
    expect(inDb.company).toBe('Acme');
  });

  it('defaults status to "applied"', async () => {
    const res = await request(app).post(api).send({ company: 'A', role: 'B' }).expect(201);
    expect(res.body.data.status).toBe('applied');
  });

  it('rejects missing required fields with field-level errors', async () => {
    const res = await request(app).post(api).send({}).expect(400);
    const fields = res.body.error.details.map((d) => d.field);
    expect(fields).toEqual(expect.arrayContaining(['company', 'role']));
    expect(await Application.countDocuments()).toBe(0);
  });

  it('rejects an invalid status, URL and negative salary', async () => {
    const res = await request(app)
      .post(api)
      .send({ ...valid, status: 'ghosted', jobUrl: 'not a url', salary: -5 })
      .expect(400);
    const fields = res.body.error.details.map((d) => d.field);
    expect(fields).toEqual(expect.arrayContaining(['status', 'jobUrl', 'salary']));
  });

  it('ignores fields that are not part of the schema', async () => {
    const res = await request(app).post(api).send({ ...valid, isAdmin: true }).expect(201);
    expect(res.body.data.isAdmin).toBeUndefined();
  });

  it('returns 400 for malformed JSON', async () => {
    const res = await request(app)
      .post(api)
      .set('Content-Type', 'application/json')
      .send('{"company": ')
      .expect(400);
    expect(res.body.error.message).toMatch(/not valid JSON/);
  });
});

describe('GET /api/applications', () => {
  beforeEach(async () => {
    await Application.insertMany([
      { company: 'Acme', role: 'Frontend Intern', status: 'applied', appliedDate: '2026-01-01' },
      { company: 'Globex', role: 'Backend Intern', status: 'interviewing', appliedDate: '2026-02-01' },
      { company: 'Initech', role: 'Frontend Dev', status: 'rejected', appliedDate: '2026-03-01' },
    ]);
  });

  it('lists all applications, newest first by default', async () => {
    const res = await request(app).get(api).expect(200);
    expect(res.body.data.map((a) => a.company)).toEqual(['Initech', 'Globex', 'Acme']);
    expect(res.body.pagination).toMatchObject({ page: 1, total: 3, totalPages: 1 });
  });

  it('filters by status', async () => {
    const res = await request(app).get(`${api}?status=interviewing`).expect(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].company).toBe('Globex');
  });

  it('searches company/role case-insensitively', async () => {
    const res = await request(app).get(`${api}?search=frontend`).expect(200);
    expect(res.body.data.map((a) => a.company).sort()).toEqual(['Acme', 'Initech']);
  });

  it('treats regex characters in search as plain text', async () => {
    const res = await request(app).get(`${api}?search=.*`).expect(200);
    expect(res.body.data).toHaveLength(0);
  });

  it('paginates results', async () => {
    const res = await request(app).get(`${api}?limit=2&page=2`).expect(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.pagination).toMatchObject({ page: 2, limit: 2, total: 3, totalPages: 2 });
  });

  it('sorts by company', async () => {
    const res = await request(app).get(`${api}?sort=company`).expect(200);
    expect(res.body.data.map((a) => a.company)).toEqual(['Acme', 'Globex', 'Initech']);
  });

  it('rejects invalid query parameters', async () => {
    await request(app).get(`${api}?status=nope`).expect(400);
    await request(app).get(`${api}?limit=1000`).expect(400);
    await request(app).get(`${api}?sort=password`).expect(400);
  });
});

describe('GET /api/applications/stats', () => {
  it('returns counts for every status, including zeros', async () => {
    await Application.insertMany([
      { company: 'A', role: 'R', status: 'applied' },
      { company: 'B', role: 'R', status: 'applied' },
      { company: 'C', role: 'R', status: 'offer' },
    ]);
    const res = await request(app).get(`${api}/stats`).expect(200);
    expect(res.body.data).toEqual({
      total: 3,
      byStatus: { wishlist: 0, applied: 2, interviewing: 0, offer: 1, rejected: 0 },
    });
  });
});

describe('GET/PATCH/DELETE /api/applications/:id', () => {
  let id;
  beforeEach(async () => {
    id = (await Application.create(valid)).id;
  });

  it('gets a single application', async () => {
    const res = await request(app).get(`${api}/${id}`).expect(200);
    expect(res.body.data.company).toBe('Acme');
  });

  it('returns 404 for an id that does not exist', async () => {
    const missing = new mongoose.Types.ObjectId().toString();
    await request(app).get(`${api}/${missing}`).expect(404);
    await request(app).patch(`${api}/${missing}`).send({ status: 'offer' }).expect(404);
    await request(app).delete(`${api}/${missing}`).expect(404);
  });

  it('returns 400 for a malformed id', async () => {
    const res = await request(app).get(`${api}/123`).expect(400);
    expect(res.body.error.details[0].field).toBe('id');
  });

  it('partially updates an application', async () => {
    const res = await request(app).patch(`${api}/${id}`).send({ status: 'interviewing' }).expect(200);
    expect(res.body.data.status).toBe('interviewing');
    expect(res.body.data.company).toBe('Acme'); // untouched

    const inDb = await Application.findById(id);
    expect(inDb.status).toBe('interviewing');
  });

  it('clears optional salary and URL when sent as null / empty', async () => {
    await Application.findByIdAndUpdate(id, { salary: 1000, jobUrl: 'https://example.com/job' });
    const res = await request(app).patch(`${api}/${id}`).send({ salary: null, jobUrl: '' }).expect(200);
    expect(res.body.data.salary).toBeNull();
    expect(res.body.data.jobUrl).toBe('');
  });

  it('rejects an update that blanks a required field', async () => {
    await request(app).patch(`${api}/${id}`).send({ company: '   ' }).expect(400);
    expect((await Application.findById(id)).company).toBe('Acme');
  });

  it('rejects an update with no valid fields', async () => {
    await request(app).patch(`${api}/${id}`).send({ foo: 'bar' }).expect(400);
  });

  it('deletes an application', async () => {
    await request(app).delete(`${api}/${id}`).expect(204);
    expect(await Application.findById(id)).toBeNull();
  });
});

describe('misc', () => {
  it('returns 404 JSON for unknown routes', async () => {
    const res = await request(app).get('/api/nope').expect(404);
    expect(res.body.error.message).toMatch(/Route not found/);
  });

  it('reports health and DB state', async () => {
    const res = await request(app).get('/api/health').expect(200);
    expect(res.body).toEqual({ status: 'ok', db: 'connected' });
  });
});
