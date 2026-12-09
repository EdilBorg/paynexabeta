const crypto = require('node:crypto');
const pool = require('../db/pool');

function stableFingerprint(value) { return crypto.createHash('sha256').update(JSON.stringify(value)).digest(); }

function buildReportFingerprint({ operationId, deviceId, taskId, taskType, errorCode, errorMessage }) {
  const stableData = { operationId: operationId || null, deviceId, taskId: taskId || null, taskType: taskType || null, errorCode: errorCode || null, errorMessage: errorMessage || null };
  return stableFingerprint(stableData);
}

async function receiveFailureReport({ operationId, deviceId, taskId, taskType, errorCode, errorMessage }) {
  const fingerprint = buildReportFingerprint({ operationId, deviceId, taskId, taskType, errorCode, errorMessage });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    try {
      // Atomic insert with ON CONFLICT - handles race conditions
      const insertResult = await client.query(
        `INSERT INTO failure_reports (operation_id, device_id, task_id, task_type, error_code, error_message, report_fingerprint)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (report_fingerprint) DO NOTHING
         RETURNING id`,
        [operationId || null, deviceId, taskId || null, taskType || null, errorCode || null, errorMessage || null, fingerprint]
      );

      if (insertResult.rowCount === 0) {
        // Duplicate - already exists
        await client.query('COMMIT');
        return { success: true, duplicate: true, message: 'Relatório duplicado ignorado.' };
      }

      // New report - increment counter in same transaction
      await client.query(
        `UPDATE app_counters SET failure_reports = failure_reports + 1, updated_at = now() WHERE id = 1`
      );

      await client.query('COMMIT');
      return { success: true, duplicate: false, message: 'Relatório de falha registado.' };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    }
  } finally {
    client.release();
  }
}

async function listFailureReports(filters = {}) {
  let query = 'SELECT * FROM failure_reports';
  const values = [];
  const clauses = [];
  if (filters.operationId) { values.push(filters.operationId); clauses.push(`operation_id = $${values.length}`); }
  if (filters.deviceId) { values.push(filters.deviceId); clauses.push(`device_id = $${values.length}`); }
  if (filters.from) { values.push(filters.from); clauses.push(`received_at >= $${values.length}`); }
  if (filters.to) { values.push(filters.to); clauses.push(`received_at <= $${values.length}`); }
  if (clauses.length) query += ` WHERE ${clauses.join(' AND ')}`;
  query += ' ORDER BY received_at DESC';
  if (filters.limit) { values.push(filters.limit); query += ` LIMIT $${values.length}`; }
  if (filters.offset) { values.push(filters.offset); query += ` OFFSET $${values.length}`; }
  const result = await pool.query(query, values);
  return result.rows;
}

module.exports = { receiveFailureReport, listFailureReports };