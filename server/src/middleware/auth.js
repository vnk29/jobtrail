const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const { verifyToken } = require('../utils/token');

/**
 * Requires a valid "Authorization: Bearer <token>" header and attaches the
 * user to req.user. Any problem results in 401 so the client can log out.
 */
function requireAuth(config) {
  return async (req, _res, next) => {
    try {
      const header = req.get('Authorization') || '';
      const [scheme, token] = header.split(' ');
      if (scheme !== 'Bearer' || !token) {
        throw ApiError.unauthorized('Authentication required');
      }

      let payload;
      try {
        payload = verifyToken(token, config.jwtSecret);
      } catch {
        throw ApiError.unauthorized('Session expired or invalid. Please log in again.');
      }

      // Check the user still exists (e.g. the account was deleted).
      const user = await User.findById(payload.sub);
      if (!user) throw ApiError.unauthorized('Account no longer exists');

      req.user = user;
      next();
    } catch (err) {
      next(err);
    }
  };
}

module.exports = requireAuth;
