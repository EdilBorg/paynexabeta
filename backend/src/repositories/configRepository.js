const pool = require('../db/pool');

async function getConfig() {
  const result = await pool.query('SELECT * FROM app_config WHERE id = 1');
  return result.rows[0] || null;
}

async function updatePhoneNumber(phoneNumber) {
  const result = await pool.query(
    `UPDATE app_config SET phone_number = $1, updated_at = now() WHERE id = 1 RETURNING *`,
    [phoneNumber]
  );
  return result.rows[0] || null;
}

async function updateAuth(username, passwordHash) {
  const result = await pool.query(
    `UPDATE app_config SET auth_username = $1, auth_password_hash = $2, updated_at = now() WHERE id = 1 RETURNING *`,
    [username, passwordHash]
  );
  return result.rows[0] || null;
}

async function getCounters() {
  const result = await pool.query('SELECT * FROM app_counters WHERE id = 1');
  return result.rows[0] || { messages_processed: 0, failure_reports: 0 };
}

async function incrementMessagesProcessed() {
  const result = await pool.query(
    `UPDATE app_counters SET messages_processed = messages_processed + 1, updated_at = now() WHERE id = 1 RETURNING messages_processed`
  );
  return result.rows[0]?.messages_processed ?? 0;
}

async function incrementFailureReports() {
  const result = await pool.query(
    `UPDATE app_counters SET failure_reports = failure_reports + 1, updated_at = now() WHERE id = 1 RETURNING failure_reports`
  );
  return result.rows[0]?.failure_reports ?? 0;
}

module.exports = {
  getConfig,
  updatePhoneNumber,
  updateAuth,
  getCounters,
  incrementMessagesProcessed,
  incrementFailureReports
};