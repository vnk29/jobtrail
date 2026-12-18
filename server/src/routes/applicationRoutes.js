const express = require('express');
const asyncHandler = require('../utils/asyncHandler');
const validate = require('../middleware/validate');
const rules = require('../validators/applicationValidator');
const ctrl = require('../controllers/applicationController');

const router = express.Router();

router
  .route('/')
  .get(rules.listRules, validate, asyncHandler(ctrl.listApplications))
  .post(rules.createRules, validate, asyncHandler(ctrl.createApplication));

// Must be declared before '/:id' so "stats" is not treated as an id.
router.get('/stats', asyncHandler(ctrl.getStats));

router
  .route('/:id')
  .get(rules.idRules, validate, asyncHandler(ctrl.getApplication))
  .patch(rules.updateRules, validate, asyncHandler(ctrl.updateApplication))
  .delete(rules.idRules, validate, asyncHandler(ctrl.deleteApplication));

module.exports = router;
