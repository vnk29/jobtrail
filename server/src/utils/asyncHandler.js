/**
 * Wraps an async route handler so a rejected promise is passed to next()
 * instead of becoming an unhandled rejection.
 */
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

module.exports = asyncHandler;
