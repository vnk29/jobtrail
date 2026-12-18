const { matchedData } = require('express-validator');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const { signToken } = require('../utils/token');

function buildAuthController(config) {
  const tokenFor = (user) => signToken(user._id, config);

  // POST /api/auth/register
  async function register(req, res) {
    const { name, email, password } = matchedData(req, { locations: ['body'] });

    if (await User.exists({ email })) {
      throw ApiError.conflict('An account with this email already exists', [
        { field: 'email', message: 'An account with this email already exists' },
      ]);
    }

    const user = await User.create({ name, email, password });
    res.status(201).json({ data: { user, token: tokenFor(user) } });
  }

  // POST /api/auth/login
  async function login(req, res) {
    const { email, password } = matchedData(req, { locations: ['body'] });

    const user = await User.findOne({ email }).select('+password');
    // Same message for an unknown email and a wrong password, so the
    // response does not reveal which emails are registered.
    if (!user || !(await user.comparePassword(password))) {
      throw ApiError.unauthorized('Invalid email or password');
    }

    res.json({ data: { user, token: tokenFor(user) } });
  }

  // GET /api/auth/me
  function me(req, res) {
    res.json({ data: { user: req.user } });
  }

  return { register, login, me };
}

module.exports = buildAuthController;
