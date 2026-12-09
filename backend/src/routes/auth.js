const express = require('express');
const { login, logout, me, changePassword } = require('../controllers/authController');
const { requireAuth } = require('../middleware/auth');

module.exports = function authRoutes() {
  const router = express.Router();
  router.post('/login', login);
  router.post('/logout', logout);
  router.get('/me', requireAuth, me);
  router.post('/change-password', requireAuth, changePassword);
  return router;
};