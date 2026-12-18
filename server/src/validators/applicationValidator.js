const { body, param, query } = require('express-validator');
const { STATUSES } = require('../models/Application');

const SORT_FIELDS = ['appliedDate', '-appliedDate', 'company', '-company', 'createdAt', '-createdAt'];

const idParam = [param('id').isMongoId().withMessage('Invalid application id')];

// `optional` is true for PATCH, where any subset of fields may be sent.
const applicationBody = (optional = false) => {
  const field = (name) => (optional ? body(name).optional() : body(name));
  return [
    field('company').isString().withMessage('Company must be text').trim()
      .notEmpty().withMessage('Company is required')
      .isLength({ max: 100 }).withMessage('Company must be at most 100 characters'),
    field('role').isString().withMessage('Role must be text').trim()
      .notEmpty().withMessage('Role is required')
      .isLength({ max: 100 }).withMessage('Role must be at most 100 characters'),
    body('status').optional().isIn(STATUSES).withMessage(`Status must be one of: ${STATUSES.join(', ')}`),
    body('location').optional().isString().trim().isLength({ max: 100 }).withMessage('Location must be at most 100 characters'),
    // An empty string is allowed so the URL can be cleared on edit.
    body('jobUrl').optional().isString().withMessage('Job URL must be text').trim()
      .if((value) => value !== '')
      .isURL({ protocols: ['http', 'https'], require_protocol: true })
      .withMessage('Job URL must be a valid http(s) URL'),
    // null is allowed so the salary can be cleared on edit.
    body('salary').optional()
      .custom((v) => v === null || (v !== '' && !Number.isNaN(Number(v)) && Number(v) >= 0))
      .withMessage('Salary must be a positive number')
      .customSanitizer((v) => (v === null ? null : Number(v))),
    body('appliedDate').optional().isISO8601().withMessage('Applied date must be a valid date').toDate(),
    body('notes').optional().isString().trim().isLength({ max: 2000 }).withMessage('Notes must be at most 2000 characters'),
  ];
};

const listQuery = [
  query('status').optional().isIn(STATUSES).withMessage(`Status must be one of: ${STATUSES.join(', ')}`),
  query('search').optional().isString().trim().isLength({ max: 100 }),
  query('sort').optional().isIn(SORT_FIELDS).withMessage(`Sort must be one of: ${SORT_FIELDS.join(', ')}`),
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer').toInt(),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100').toInt(),
];

module.exports = {
  createRules: applicationBody(false),
  updateRules: [...idParam, ...applicationBody(true)],
  idRules: idParam,
  listRules: listQuery,
};
