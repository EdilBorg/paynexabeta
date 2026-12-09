const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { requireDeviceAuth } = require('../middleware/deviceAuth');
const { receive, list } = require('../controllers/failureReportController');

module.exports = function failureReportRoutes() {
  const router = express.Router();
  router.post('/', requireDeviceAuth, receive);
  router.get('/', requireAuth, list);
  return router;
};