const express = require('express');
const { requireDeviceAuth } = require('../middleware/deviceAuth');
const { claimNext, receive, renew, complete, fail, health, publicHealth } = require('../controllers/androidController');

module.exports = function androidRoutes() {
  const router = express.Router();
  router.get('/health/public', publicHealth);
  router.use(requireDeviceAuth);
  router.get('/health', health);
  router.post('/claim', claimNext);
  router.post('/receive', receive);
  router.post('/renew', renew);
  router.post('/complete', complete);
  router.post('/fail', fail);
  return router;
};