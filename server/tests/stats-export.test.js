const request = require('supertest');
const { Application } = require('../src/models/Application');
const { makeApp, registerUser } = require('./helpers');

const app = makeApp();
const api = '/api/applications';
const DAY = 24 * 60 * 60 * 1000;
const daysFromNow = (n) => new Date(Date.now() + n * DAY);

let auth;
let userId;
beforeEach(async () => {
  ({ auth, user: { id: userId } } = await registerUser(app));
});

const add = (fields) => Application.create({ company: 'C', role: 'R', user: userId, ...fields });

describe('GET /api/applications/stats', () => {
  it('returns zeros for a new user', async () => {
    const res = await request(app).get(`${api}/stats`).set(auth).expect(200);
    expect(res.body.data).toEqual({
      total: 0,
      byStatus: { wishlist: 0, applied: 0, interviewing: 0, offer: 0, rejected: 0 },
      responseRate: 0,
      followUps: { overdue: 0, upcoming: [] },
    });
  });

  it('counts every status and computes the response rate', async () => {
    await add({ status: 'wishlist' });
    await add({ status: 'applied' });
    await add({ status: 'applied' });
    await add({ status: 'interviewing' });
    await add({ status: 'offer' });
    await add({ status: 'rejected' });

    const res = await request(app).get(`${api}/stats`).set(auth).expect(200);
    expect(res.body.data.total).toBe(6);
    expect(res.body.data.byStatus).toEqual({ wishlist: 1, applied: 2, interviewing: 1, offer: 1, rejected: 1 });
    // (interviewing + offer) / (total - wishlist) = 2 / 5 = 40%
    expect(res.body.data.responseRate).toBe(40);
  });

  it('lists upcoming follow-ups (next 7 days) soonest first and counts overdue ones', async () => {
    await add({ company: 'Later', followUpDate: daysFromNow(5) });
    await add({ company: 'Soon', followUpDate: daysFromNow(1) });
    await add({ company: 'TooFar', followUpDate: daysFromNow(30) });
    await add({ company: 'Overdue1', followUpDate: daysFromNow(-2) });
    await add({ company: 'Overdue2', followUpDate: daysFromNow(-10) });
    // Closed applications don't need follow-ups
    await add({ company: 'ClosedOverdue', status: 'rejected', followUpDate: daysFromNow(-3) });
    await add({ company: 'ClosedSoon', status: 'offer', followUpDate: daysFromNow(2) });
    await add({ company: 'NoDate' });

    const res = await request(app).get(`${api}/stats`).set(auth).expect(200);
    const { overdue, upcoming } = res.body.data.followUps;
    expect(overdue).toBe(2);
    expect(upcoming.map((a) => a.company)).toEqual(['Soon', 'Later']);
    expect(Object.keys(upcoming[0]).sort()).toEqual(['company', 'followUpDate', 'id', 'role', 'status']);
  });

  it('limits the upcoming list to 5 items', async () => {
    for (let i = 1; i <= 7; i += 1) await add({ company: `F${i}`, followUpDate: daysFromNow(i % 7) });
    const res = await request(app).get(`${api}/stats`).set(auth).expect(200);
    expect(res.body.data.followUps.upcoming).toHaveLength(5);
  });
});

describe('GET /api/applications/export', () => {
  it('downloads a CSV with a header row and one row per application', async () => {
    await add({ company: 'Acme', role: 'Dev', status: 'offer', salary: 1000, appliedDate: new Date('2026-01-15') });
    await add({ company: 'Globex', role: 'QA', appliedDate: new Date('2026-01-10') });

    const res = await request(app).get(`${api}/export`).set(auth).expect(200);
    expect(res.headers['content-type']).toMatch(/text\/csv/);
    expect(res.headers['content-disposition']).toMatch(/attachment; filename="jobtrail-applications.csv"/);

    const lines = res.text.replace(/^\uFEFF/, '').split('\r\n');
    expect(lines[0]).toBe('Company,Role,Status,Location,Salary,Applied,Follow-up,Job URL,Notes');
    expect(lines).toHaveLength(3);
    expect(lines[1]).toBe('Acme,Dev,offer,,1000,2026-01-15,,,');
  });

  it('respects status and search filters', async () => {
    await add({ company: 'Acme', status: 'offer' });
    await add({ company: 'Globex', status: 'applied' });
    const res = await request(app).get(`${api}/export?status=offer`).set(auth).expect(200);
    expect(res.text).toContain('Acme');
    expect(res.text).not.toContain('Globex');
  });

  it('escapes commas, quotes, newlines and neutralises spreadsheet formulas', async () => {
    await add({ company: 'Acme, Inc', role: 'Dev "Lead"', notes: 'line1\nline2', location: '=HYPERLINK("x")' });
    const res = await request(app).get(`${api}/export`).set(auth).expect(200);
    expect(res.text).toContain('"Acme, Inc","Dev ""Lead"""');
    expect(res.text).toContain('"line1\nline2"');
    expect(res.text).toContain(`"'=HYPERLINK(""x"")"`);
  });

  it('rejects invalid filters', async () => {
    await request(app).get(`${api}/export?status=bogus`).set(auth).expect(400);
  });
});
