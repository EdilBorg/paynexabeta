const { describe, it, before, after } = require('node:test');
const assert = require('node:assert');
const bcrypt = require('bcryptjs');
const { Pool } = require('pg');

const DATABASE_URL = process.env.DATABASE_URL;

if (!DATABASE_URL) {
  throw new Error('DATABASE_URL deve estar definida nas variáveis de ambiente para executar os testes de integração.');
}

// Proteção adicional: impedir execução acidental contra base de dados de produção
// Considera produção se a URL contiver indicadores explícitos de produção E não for um ambiente de desenvolvimento/teste conhecido
const prodIndicators = ['production', 'prod'];
const devIndicators = ['dev', 'test', 'local', 'paynexa_dev'];
const isExplicitlyProduction = prodIndicators.some(indicator => DATABASE_URL.includes(indicator));
const isKnownDevelopment = devIndicators.some(indicator => DATABASE_URL.includes(indicator));
const isProductionDb = isExplicitlyProduction && !isKnownDevelopment;
if (isProductionDb && process.env.NODE_ENV !== 'test') {
  throw new Error('Testes de integração não podem ser executados contra base de dados de produção. Use uma base de dados de teste dedicada.');
}

let pool;

before(async () => {
  pool = new Pool({ connectionString: DATABASE_URL, max: 5 });
});

after(async () => {
  await pool.end();
});

describe('Database Schema', () => {
  it('should have all required tables', async () => {
    const tables = await pool.query(`
      SELECT table_name FROM information_schema.tables
      WHERE table_schema = 'public'
      AND table_name IN (
        'app_config', 'app_counters', 'user_sessions',
        'integration_operations', 'integration_operation_requests',
        'integration_operation_events', 'integration_operation_attempts',
        'integration_operation_deliveries', 'integration_delivery_outbox',
        'failure_reports'
      )
    `);
    assert.strictEqual(tables.rows.length, 10, 'All 10 tables should exist');
  });

  it('should have app_config with admin user', async () => {
    const config = await pool.query('SELECT auth_username, auth_password_hash FROM app_config WHERE id = 1');
    assert.strictEqual(config.rows.length, 1);
    assert.strictEqual(config.rows[0].auth_username, 'admin');
    assert.ok(config.rows[0].auth_password_hash.startsWith('$2a$'));
  });

  it('should have app_counters initialized', async () => {
    const counters = await pool.query('SELECT messages_processed, failure_reports FROM app_counters WHERE id = 1');
    assert.strictEqual(counters.rows.length, 1);
    // pg returns bigint as string by default
    assert.ok(typeof counters.rows[0].messages_processed === 'number' || typeof counters.rows[0].messages_processed === 'string');
    assert.ok(typeof counters.rows[0].failure_reports === 'number' || typeof counters.rows[0].failure_reports === 'string');
  });
});

describe('Auth Bootstrap', () => {
  it('should have valid bcrypt hash for configured password', async () => {
    const config = await pool.query('SELECT auth_password_hash FROM app_config WHERE id = 1');
    const hash = config.rows[0].auth_password_hash;
    // Test that the hash is a valid bcrypt hash (starts with $2a$, $2b$, or $2y$)
    assert.ok(hash.startsWith('$2a$') || hash.startsWith('$2b$') || hash.startsWith('$2y$'), 'Password hash should be a valid bcrypt hash');
  });
});

describe('Integration Operations Schema', () => {
  it('should have correct status constraints', async () => {
    const constraints = await pool.query(`
      SELECT conname, pg_get_constraintdef(oid) as def
      FROM pg_constraint
      WHERE conrelid = 'integration_operations'::regclass
      AND contype = 'c'
    `);
    const statusCheck = constraints.rows.find(r => r.conname.includes('status_check') && !r.conname.includes('delivery_status'));
    assert.ok(statusCheck, 'Status check constraint should exist');
    const def = statusCheck.def;
    assert.ok(def.includes('WAITING_STAGE_1'));
    assert.ok(def.includes('WAITING_STAGE_2'));
    assert.ok(def.includes('WAITING_STAGE_3'));
    assert.ok(def.includes('WAITING_DELIVERY'));
    assert.ok(def.includes('COMPLETED'));
    assert.ok(def.includes('FAILED'));
  });

  it('should have delivery_phone column', async () => {
    const cols = await pool.query(`
      SELECT column_name FROM information_schema.columns
      WHERE table_name = 'integration_operations' AND column_name = 'delivery_phone'
    `);
    assert.ok(cols.rows.length >= 1, 'delivery_phone column should exist');
  });
});

describe('Failure Reports', () => {
  it('should have unique index on report_fingerprint', async () => {
    const idx = await pool.query(`
      SELECT indexname FROM pg_indexes
      WHERE tablename = 'failure_reports' AND indexname = 'failure_reports_fingerprint_idx'
    `);
    assert.strictEqual(idx.rows.length, 1, 'Unique index on report_fingerprint should exist');
  });
});

console.log('Running database schema tests...');