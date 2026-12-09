const express = require('express');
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
const { errorHandler } = require('./middleware/errorHandler');

const app = express();
app.use(express.json());
app.use(cookieParser());

const redisDeviceTaskQueue = createRedisDeviceTaskQueue();
const integrationOperationService = createIntegrationOperationService({
  integrationOperationRepository: integrationOperationRepository(),
  deviceTaskService: deviceTaskService,
  configRepository
});

app.use('/api/auth', authRoutes());
app.use('/api/integration-operations', integrationOperationRoutes({ integrationOperationService }));
app.use('/api/dashboard', dashboardRoutes());
app.use('/api/failure-reports', failureReportRoutes());

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.use(errorHandler);

module.exports = app;