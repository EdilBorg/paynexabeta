const express = require('express');
const { asyncHandler } = require('../middleware/asyncHandler');
const { requireAuth } = require('../middleware/auth');
const createController = require('../controllers/integrationOperationController');

module.exports = function integrationOperationRoutes(dependencies) {
  const router = express.Router();
  const controller = createController(dependencies);
  router.use(asyncHandler(requireAuth));
  router.post('/', asyncHandler(controller.stage1));
  router.post('/:operationId/stage-2', asyncHandler(controller.stage2));
  router.post('/:operationId/stage-3', asyncHandler(controller.stage3));
  router.get('/', asyncHandler(controller.list));
  router.get('/:operationId/status', asyncHandler(controller.status));
  router.get('/:operationId/events', asyncHandler(controller.events));
  router.delete('/:operationId/data', asyncHandler(controller.deleteData));
  return router;
};