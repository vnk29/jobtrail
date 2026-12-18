const express = require('express');
const asyncHandler = require('../utils/asyncHandler');
const validate = require('../middleware/validate');
const requireAuth = require('../middleware/auth');
const rules = require('../validators/applicationValidator');
const ctrl = require('../controllers/applicationController');

function applicationRoutes(config) {
  const router = express.Router();

  // Every application endpoint requires a logged-in user.
  router.use(requireAuth(config));

  router
    .route('/')
    .get(rules.listRules, validate, asyncHandler(ctrl.listApplications))
    .post(rules.createRules, validate, asyncHandler(ctrl.createApplication));

  // Fixed paths must be declared before '/:id' so they aren't read as ids.
  router.get('/stats', asyncHandler(ctrl.getStats));
  router.get('/export', rules.listRules, validate, asyncHandler(ctrl.exportApplications));

  router
    .route('/:id')
    .get(rules.idRules, validate, asyncHandler(ctrl.getApplication))
    .patch(rules.updateRules, validate, asyncHandler(ctrl.updateApplication))
    .delete(rules.idRules, validate, asyncHandler(ctrl.deleteApplication));

  return router;
}

module.exports = applicationRoutes;
