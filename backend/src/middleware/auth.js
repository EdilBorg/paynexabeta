const crypto = require('node:crypto');
const bcrypt = require('bcryptjs');
const pool = require('../db/pool');
const { authSecret, sessionTtlSeconds, secureCookies } = require('../config/env');

const SESSION_COOKIE_NAME = 'paynexa_session';
const SESSION_TTL_MS = sessionTtlSeconds * 1000;

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

async function createSession(userId) {
  const token = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(token);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  await pool.query(
    `INSERT INTO user_sessions (user_id, token_hash, expires_at) VALUES ($1, $2, $3)`,
    [userId, tokenHash, expiresAt]
  );
  return { token, expiresAt };
}

async function validateSession(token) {
  if (!token) return null;
  const tokenHash = hashToken(token);
  const result = await pool.query(
    `SELECT s.user_id, s.expires_at, u.username
     FROM user_sessions s
     JOIN app_config u ON u.id = 1
     WHERE s.token_hash = $1 AND s.expires_at > now()`,
    [tokenHash]
  );
  if (result.rows.length === 0) return null;
  return { userId: result.rows[0].user_id, username: result.rows[0].username };
}

async function deleteSession(token) {
  if (!token) return;
  const tokenHash = hashToken(token);
  await pool.query(`DELETE FROM user_sessions WHERE token_hash = $1`, [tokenHash]);
}

function setSessionCookie(res, token, expiresAt) {
  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: secureCookies,
    sameSite: 'lax',
    expires: expiresAt,
    path: '/'
  });
}

function clearSessionCookie(res) {
  res.clearCookie(SESSION_COOKIE_NAME, { path: '/', httpOnly: true, secure: secureCookies, sameSite: 'lax' });
}

async function requireAuth(req, res, next) {
  const token = req.cookies?.[SESSION_COOKIE_NAME];
  const session = await validateSession(token);
  if (!session) {
    return res.status(401).json({ success: false, error: 'Não autenticado' });
  }
  req.user = session;
  next();
}

module.exports = {
  createSession,
  validateSession,
  deleteSession,
  setSessionCookie,
  clearSessionCookie,
  requireAuth,
  SESSION_COOKIE_NAME
};