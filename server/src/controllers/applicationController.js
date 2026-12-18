const { matchedData } = require('express-validator');
const { Application, STATUSES, CLOSED_STATUSES } = require('../models/Application');
const ApiError = require('../utils/ApiError');
const { toCsv } = require('../utils/csv');

const DAY_MS = 24 * 60 * 60 * 1000;
const UPCOMING_DAYS = 7;

// Escape user input before using it inside a RegExp.
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const startOfTodayUtc = () => {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  return d;
};

// Mongo filter for the current user plus optional status / search.
function buildFilter(userId, { status, search }) {
  const filter = { user: userId };
  if (status) filter.status = status;
  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ company: rx }, { role: rx }, { location: rx }];
  }
  return filter;
}

// Loads an application owned by the current user, or 404s. Another user's
// record is reported as "not found" so its existence is not revealed.
async function findOwned(req) {
  const app = await Application.findOne({ _id: req.params.id, user: req.user._id });
  if (!app) throw ApiError.notFound('Application not found');
  return app;
}

// GET /api/applications?status=&search=&sort=&page=&limit=
async function listApplications(req, res) {
  const { status, search, sort = '-appliedDate', page = 1, limit = 20 } = matchedData(req, { locations: ['query'] });
  const filter = buildFilter(req.user._id, { status, search });

  const [items, total] = await Promise.all([
    // _id as a tie-breaker keeps pagination stable when sort values are equal.
    Application.find(filter).sort(`${sort} -_id`).skip((page - 1) * limit).limit(limit),
    Application.countDocuments(filter),
  ]);

  res.json({
    data: items,
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  });
}

// GET /api/applications/stats
async function getStats(req, res) {
  const today = startOfTodayUtc();
  const horizon = new Date(today.getTime() + (UPCOMING_DAYS + 1) * DAY_MS);
  const open = { user: req.user._id, status: { $nin: CLOSED_STATUSES } };

  const [rows, overdue, upcoming] = await Promise.all([
    Application.aggregate([
      { $match: { user: req.user._id } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Application.countDocuments({ ...open, followUpDate: { $ne: null, $lt: today } }),
    Application.find({ ...open, followUpDate: { $gte: today, $lt: horizon } })
      .sort('followUpDate')
      .limit(5)
      .select('company role status followUpDate'),
  ]);

  // Always return every status, even those with 0 applications.
  const byStatus = Object.fromEntries(STATUSES.map((s) => [s, 0]));
  rows.forEach((r) => { byStatus[r._id] = r.count; });
  const total = Object.values(byStatus).reduce((a, b) => a + b, 0);

  // Share of sent applications (wishlist excluded) that reached interview or offer.
  const sent = total - byStatus.wishlist;
  const responseRate = sent ? Math.round(((byStatus.interviewing + byStatus.offer) / sent) * 100) : 0;

  res.json({
    data: { total, byStatus, responseRate, followUps: { overdue, upcoming } },
  });
}

// GET /api/applications/export?status=&search=&sort=  -> CSV file
async function exportApplications(req, res) {
  const { status, search, sort = '-appliedDate' } = matchedData(req, { locations: ['query'] });
  const items = await Application.find(buildFilter(req.user._id, { status, search }))
    .sort(`${sort} -_id`)
    .lean();

  const csv = toCsv(
    [
      { key: 'company', label: 'Company' },
      { key: 'role', label: 'Role' },
      { key: 'status', label: 'Status' },
      { key: 'location', label: 'Location' },
      { key: 'salary', label: 'Salary' },
      { key: 'appliedDate', label: 'Applied' },
      { key: 'followUpDate', label: 'Follow-up' },
      { key: 'jobUrl', label: 'Job URL' },
      { key: 'notes', label: 'Notes' },
    ],
    items
  );

  res.set('Content-Type', 'text/csv; charset=utf-8');
  res.set('Content-Disposition', 'attachment; filename="jobtrail-applications.csv"');
  res.send(`\uFEFF${csv}`); // BOM so Excel reads it as UTF-8
}

// GET /api/applications/:id
async function getApplication(req, res) {
  res.json({ data: await findOwned(req) });
}

// POST /api/applications
async function createApplication(req, res) {
  // matchedData only returns fields that passed validation, so unknown
  // fields in the body (user, _id, statusHistory, ...) are ignored.
  const fields = matchedData(req, { locations: ['body'] });
  const app = await Application.create({ ...fields, user: req.user._id });
  res.status(201).json({ data: app });
}

// PATCH /api/applications/:id
async function updateApplication(req, res) {
  const updates = matchedData(req, { locations: ['body'] });
  if (Object.keys(updates).length === 0) {
    throw ApiError.badRequest('No valid fields to update');
  }
  const app = await findOwned(req);
  app.set(updates);
  await app.save(); // runs schema validation and the status-history hook
  res.json({ data: app });
}

// DELETE /api/applications/:id
async function deleteApplication(req, res) {
  const { deletedCount } = await Application.deleteOne({ _id: req.params.id, user: req.user._id });
  if (deletedCount === 0) throw ApiError.notFound('Application not found');
  res.status(204).end();
}

module.exports = {
  listApplications,
  getStats,
  exportApplications,
  getApplication,
  createApplication,
  updateApplication,
  deleteApplication,
};
