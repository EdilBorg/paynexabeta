const express = require('express');
const { asyncHandler } = require('../middleware/asyncHandler');
const { requireDeviceAuth } = require('../middleware/deviceAuth');
const { claimNext, receive, renew, complete, fail, health, publicHealth } = require('../controllers/androidController');

module.exports = function androidRoutes() {
  const router = express.Router();
  router.get('/health/public', asyncHandler(publicHealth));
  router.use(asyncHandler(requireDeviceAuth));
  router.get('/health', asyncHandler(health));
  router.post('/claim', asyncHandler(claimNext));
  router.post('/receive', asyncHandler(receive));
  router.post('/renew', asyncHandler(renew));
  router.post('/complete', asyncHandler(complete));
  router.post('/fail', asyncHandler(fail));
  return router;
};