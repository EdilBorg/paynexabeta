const express = require('express');
const { asyncHandler } = require('../middleware/asyncHandler');
const { login, logout, me, changePassword } = require('../controllers/authController');
const { requireAuth } = require('../middleware/auth');

module.exports = function authRoutes() {
  const router = express.Router();
  router.post('/login', asyncHandler(login));
  router.post('/logout', asyncHandler(logout));
  router.get('/me', asyncHandler(requireAuth), asyncHandler(me));
  router.post('/change-password', asyncHandler(requireAuth), asyncHandler(changePassword));
  return router;
};