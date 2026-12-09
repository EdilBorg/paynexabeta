const express = require('express');
const { receive, list } = require('../controllers/failureReportController');

module.exports = function failureReportRoutes() {
  const router = express.Router();
  router.post('/', receive);
  router.get('/', list);
  return router;
};