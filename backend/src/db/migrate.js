const fs = require('node:fs/promises');
const path = require('node:path');
const pool = require('./pool');

const MIGRATIONS_TABLE = 'schema_migrations';
const LEGACY_MIGRATIONS_TABLE = 'schema_migrations_simple';

async function migrate() {
  const migrationsDirectory = path.resolve(__dirname, '../../../database/migrations');
  const files = (await fs.readdir(migrationsDirectory))
    .filter((file) => file.endsWith('.sql'))
    .sort();

  const client = await pool.connect();
  try {
    // Create both tables for compatibility
    await client.query(`
      CREATE TABLE IF NOT EXISTS ${MIGRATIONS_TABLE} (
        filename text PRIMARY KEY,
        applied_at timestamptz NOT NULL DEFAULT now()
      )
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS ${LEGACY_MIGRATIONS_TABLE} (
        filename text PRIMARY KEY,
        applied_at timestamptz NOT NULL DEFAULT now()
      )
    `);

    // Migrate legacy records if needed
    const legacyRecords = await client.query(
      `SELECT filename FROM ${LEGACY_MIGRATIONS_TABLE} WHERE filename NOT IN (SELECT filename FROM ${MIGRATIONS_TABLE})`
    );
    for (const record of legacyRecords.rows) {
      await client.query(
        `INSERT INTO ${MIGRATIONS_TABLE} (filename, applied_at) VALUES ($1, NOW()) ON CONFLICT DO NOTHING`,
        [record.filename]
      );
    }

    for (const filename of files) {
      // Check both tables
      const applied = await client.query(
        `SELECT 1 FROM ${MIGRATIONS_TABLE} WHERE filename = $1
         UNION
         SELECT 1 FROM ${LEGACY_MIGRATIONS_TABLE} WHERE filename = $1`,
        [filename]
      );
      if (applied.rowCount > 0) continue;

      const sql = await fs.readFile(path.join(migrationsDirectory, filename), 'utf8');
      await client.query('BEGIN');
      try {
        await client.query(sql);
        await client.query(`INSERT INTO ${MIGRATIONS_TABLE} (filename) VALUES ($1)`, [filename]);
        await client.query(`INSERT INTO ${LEGACY_MIGRATIONS_TABLE} (filename) VALUES ($1)`, [filename]);
        await client.query('COMMIT');
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      }
    }
  } finally {
    client.release();
  }
}

if (require.main === module) {
  migrate()
    .then(() => pool.end())
    .catch(async (error) => {
      console.error('Falha nas migrações:', error.message);
      await pool.end();
      process.exitCode = 1;
    });
}

module.exports = migrate;