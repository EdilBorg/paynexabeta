require('./config/env');
const app = require('./app');
const { port } = require('./config/env');
const deviceTaskService = require('./services/deviceTaskService');
const { close: closeDeviceTaskQueue, recoverExpired, drainRecovered } = deviceTaskService;
const { initializeAuthFromEnv } = require('./repositories/configRepository');
const { createIntegrationOperationService } = require('./services/integrationOperationService');
const integrationOperationRepository = require('./repositories/integrationOperationRepository');
const configRepository = require('./repositories/configRepository');

let outboxWorkerTimer = null;
let recoveryWorkerTimer = null;
let isShuttingDown = false;

async function startOutboxWorker() {
  if (isShuttingDown) return;
  const integrationOperationService = createIntegrationOperationService({
    integrationOperationRepository: integrationOperationRepository(),
    deviceTaskService,
    configRepository
  });

  try {
    const result = await integrationOperationService.reconcileOutbox({ limit: 50 });
    if (result.processed > 0) {
      console.log(`[OUTBOX] Processadas: ${result.processed}, Despachadas: ${result.dispatched}, Falhadas: ${result.failed}`);
    }
  } catch (err) {
    console.error('[OUTBOX] Erro:', err.message);
  }

  if (!isShuttingDown) {
    outboxWorkerTimer = setTimeout(startOutboxWorker, 30000);
  }
}

async function startRecoveryWorker() {
  if (isShuttingDown) return;
  try {
    const recovered = await recoverExpired();
    if (recovered.length > 0) {
      console.log(`[RECOVERY] Leases recuperados: ${recovered.length}`);
      await drainRecovered();
    }
  } catch (err) {
    console.error('[RECOVERY] Erro:', err.message);
  }

  if (!isShuttingDown) {
    recoveryWorkerTimer = setTimeout(startRecoveryWorker, 10000);
  }
}

async function start() {
  await initializeAuthFromEnv();
  const server = app.listen(port, () => {
    console.log(`Servidor a correr na porta ${port}`);
    startOutboxWorker();
    startRecoveryWorker();
  });

  const shutdown = async (signal) => {
    console.log(`${signal} recebido, a encerrar...`);
    isShuttingDown = true;

    if (outboxWorkerTimer) clearTimeout(outboxWorkerTimer);
    if (recoveryWorkerTimer) clearTimeout(recoveryWorkerTimer);

    server.close(async () => {
      await closeDeviceTaskQueue();
      console.log('Servidor encerrado.');
      process.exit(0);
    });
    setTimeout(() => {
      console.error('Encerramento forçado.');
      process.exit(1);
    }, 10000);
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

start().catch((err) => {
  console.error('Falha no arranque:', err.message);
  process.exit(1);
});