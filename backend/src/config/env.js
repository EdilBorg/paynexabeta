const dotenv = require('dotenv');

dotenv.config();

const port = Number.parseInt(process.env.PORT || '3000', 10);
const nodeEnv = process.env.NODE_ENV || 'development';

if (Number.isNaN(port) || port < 1 || port > 65535) {
  throw new Error('PORT deve ser um número entre 1 e 65535.');
}

const requiredInProduction = ['AUTH_SECRET', 'APP_USERNAME', 'APP_PASSWORD', 'DEVICE_SECRET', 'DEVICE_ID'];

if (nodeEnv === 'production') {
  const missing = requiredInProduction.filter((key) => !process.env[key]);
  if (missing.length > 0) {
    throw new Error(`Variáveis de ambiente obrigatórias em produção não definidas: ${missing.join(', ')}`);
  }
  if (process.env.AUTH_SECRET.length < 32) {
    throw new Error('AUTH_SECRET deve ter pelo menos 32 caracteres em produção.');
  }
}

module.exports = {
  nodeEnv,
  port,
  databaseUrl: process.env.DATABASE_URL || '',
  authSecret: process.env.AUTH_SECRET || (nodeEnv === 'production' ? undefined : 'development-only-change-me'),
  sessionTtlSeconds: 60 * 60 * 8,
  secureCookies: nodeEnv === 'production',
  appUsername: process.env.APP_USERNAME || (nodeEnv === 'production' ? undefined : 'admin'),
  appPassword: process.env.APP_PASSWORD || (nodeEnv === 'production' ? undefined : 'changeme'),
  deviceSecret: process.env.DEVICE_SECRET || (nodeEnv === 'production' ? undefined : ''),
  deviceId: process.env.DEVICE_ID || (nodeEnv === 'production' ? undefined : '00000000-0000-0000-0000-000000000001')
};