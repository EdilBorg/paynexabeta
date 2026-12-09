const express = require('express');
const { requireAuth } = require('../middleware/auth');
const createController = require('../controllers/integrationOperationController');

module.exports = function integrationOperationRoutes(dependencies) {
  const router = express.Router();
  const controller = createController(dependencies);
  router.use(requireAuth);
  router.post('/', controller.stage1);
  router.post('/:operationId/stage-2', controller.stage2);
  router.post('/:operationId/stage-3', controller.stage3);
  router.get('/', controller.list);
  router.get('/:operationId/status', controller.status);
  router.get('/:operationId/events', controller.events);
  router.delete('/:operationId/data', controller.deleteData);
  return router;
};