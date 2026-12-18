const { matchedData } = require('express-validator');
const { Application, STATUSES } = require('../models/Application');
const ApiError = require('../utils/ApiError');

// Escape user input before using it inside a RegExp.
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// GET /api/applications?status=&search=&sort=&page=&limit=
async function listApplications(req, res) {
  const { status, search, sort = '-appliedDate', page = 1, limit = 20 } = matchedData(req, { locations: ['query'] });

  const filter = {};
  if (status) filter.status = status;
  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ company: rx }, { role: rx }, { location: rx }];
  }

  const [items, total] = await Promise.all([
    Application.find(filter).sort(sort).skip((page - 1) * limit).limit(limit),
    Application.countDocuments(filter),
  ]);

  res.json({
    data: items,
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  });
}

// GET /api/applications/stats
async function getStats(_req, res) {
  const rows = await Application.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]);

  // Always return every status, even those with 0 applications.
  const byStatus = Object.fromEntries(STATUSES.map((s) => [s, 0]));
  rows.forEach((r) => { byStatus[r._id] = r.count; });
  const total = Object.values(byStatus).reduce((a, b) => a + b, 0);

  res.json({ data: { total, byStatus } });
}

// GET /api/applications/:id
async function getApplication(req, res) {
  const app = await Application.findById(req.params.id);
  if (!app) throw ApiError.notFound('Application not found');
  res.json({ data: app });
}

// POST /api/applications
async function createApplication(req, res) {
  // matchedData only returns fields that passed validation, so unknown
  // fields in the body (e.g. _id, createdAt) are ignored.
  const app = await Application.create(matchedData(req, { locations: ['body'] }));
  res.status(201).json({ data: app });
}

// PATCH /api/applications/:id
async function updateApplication(req, res) {
  const updates = matchedData(req, { locations: ['body'] });
  if (Object.keys(updates).length === 0) {
    throw ApiError.badRequest('No valid fields to update');
  }
  const app = await Application.findByIdAndUpdate(req.params.id, updates, {
    returnDocument: 'after',
    runValidators: true,
  });
  if (!app) throw ApiError.notFound('Application not found');
  res.json({ data: app });
}

// DELETE /api/applications/:id
async function deleteApplication(req, res) {
  const app = await Application.findByIdAndDelete(req.params.id);
  if (!app) throw ApiError.notFound('Application not found');
  res.status(204).end();
}

module.exports = {
  listApplications,
  getStats,
  getApplication,
  createApplication,
  updateApplication,
  deleteApplication,
};
