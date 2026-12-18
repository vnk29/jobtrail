const { body } = require('express-validator');

const email = body('email')
  .isString().withMessage('Email is required')
  .trim()
  .notEmpty().withMessage('Email is required')
  .isEmail().withMessage('Enter a valid email address')
  .toLowerCase();

// bcrypt truncates at 72 bytes. Validate byte length, not character length.
const passwordByteLength = (value) => {
  if (typeof value !== 'string') return false;
  return Buffer.byteLength(value, 'utf8') <= 72;
};

const registerRules = [
  body('name').isString().withMessage('Name is required').trim()
    .notEmpty().withMessage('Name is required')
    .isLength({ max: 60 }).withMessage('Name must be at most 60 characters'),
  email,
  // bcrypt only uses the first 72 bytes, hence the upper limit.
  body('password').isString().withMessage('Password is required')
    .isLength({ min: 8 }).withMessage('Password must be at least 8 characters')
    .custom(passwordByteLength).withMessage('Password must be at most 72 bytes')
    .matches(/[A-Za-z]/).withMessage('Password must contain a letter')
    .matches(/\d/).withMessage('Password must contain a number'),
];

const loginRules = [
  email,
  body('password').isString().withMessage('Password is required')
    .notEmpty().withMessage('Password is required'),
];

module.exports = { registerRules, loginRules };
