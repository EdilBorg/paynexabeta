const express = require('express');
const { asyncHandler } = require('../middleware/asyncHandler');
const { requireAuth } = require('../middleware/auth');
const { requireDeviceAuth } = require('../middleware/deviceAuth');
const { receive, list } = require('../controllers/failureReportController');

module.exports = function failureReportRoutes() {
  const router = express.Router();
  router.post('/', asyncHandler(requireDeviceAuth), asyncHandler(receive));
  router.get('/', asyncHandler(requireAuth), asyncHandler(list));
  return router;
};