const express = require('express');
const { asyncHandler } = require('../middleware/asyncHandler');
const { requireAuth } = require('../middleware/auth');
const { dashboard, updatePhone } = require('../controllers/dashboardController');

module.exports = function dashboardRoutes() {
  const router = express.Router();
  router.use(asyncHandler(requireAuth));
  router.get('/', asyncHandler(dashboard));
  router.post('/phone', asyncHandler(updatePhone));
  return router;
};