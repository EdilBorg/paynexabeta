const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { dashboard, updatePhone } = require('../controllers/dashboardController');

module.exports = function dashboardRoutes() {
  const router = express.Router();
  router.use(requireAuth);
  router.get('/', dashboard);
  router.post('/phone', updatePhone);
  return router;
};