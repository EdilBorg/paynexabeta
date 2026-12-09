const express = require('express');
const path = require('node:path');
const cookieParser = require('cookie-parser');
const { createIntegrationOperationService } = require('./services/integrationOperationService');
const { createRedisDeviceTaskQueue } = require('./services/redisDeviceTaskQueue');
const integrationOperationRepository = require('./repositories/integrationOperationRepository');
const configRepository = require('./repositories/configRepository');
const { deviceTaskService } = require('./services/deviceTaskService');
const authRoutes = require('./routes/auth');
const integrationOperationRoutes = require('./routes/integrationOperations');
const dashboardRoutes = require('./routes/dashboard');
const failureReportRoutes = require('./routes/failureReports');
const androidRoutes = require('./routes/android');
const { errorHandler } = require('./middleware/errorHandler');

const app = express();
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());

// Basic rate limiting for auth endpoints
const authLimiter = (() => {
  const attempts = new Map();
  const WINDOW_MS = 15 * 60 * 1000; // 15 minutes
  const MAX_ATTEMPTS = 10;
  return (req, res, next) => {
    const ip = req.ip || req.connection.remoteAddress;
    const now = Date.now();
    const record = attempts.get(ip) || { count: 0, windowStart: now };
    if (now - record.windowStart > WINDOW_MS) {
      record.count = 0;
      record.windowStart = now;
    }
    record.count++;
    attempts.set(ip, record);
    if (record.count > MAX_ATTEMPTS) {
      return res.status(429).json({ success: false, error: 'Muitas tentativas. Tente novamente mais tarde.' });
    }
    next();
  };
})();

const publicDir = path.join(__dirname, '../../frontend/public');
app.use(express.static(publicDir));

const redisDeviceTaskQueue = createRedisDeviceTaskQueue();
const integrationOperationService = createIntegrationOperationService({
  integrationOperationRepository: integrationOperationRepository(),
  deviceTaskService: deviceTaskService,
  configRepository
});

app.use('/api/auth', authLimiter, authRoutes());
app.use('/api/integration-operations', integrationOperationRoutes({ integrationOperationService }));
app.use('/api/dashboard', dashboardRoutes());
app.use('/api/failure-reports', failureReportRoutes());
app.use('/api/android', androidRoutes());

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.get('*', (req, res) => {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ success: false, error: 'Endpoint não encontrado' });
  }
  // Only serve index.html for root path. Other non-API paths return 404.
  if (req.path === '/') {
    return res.sendFile(path.join(publicDir, 'index.html'));
  }
  return res.status(404).json({ success: false, error: 'Não encontrado' });
});

app.use(errorHandler);

module.exports = app;