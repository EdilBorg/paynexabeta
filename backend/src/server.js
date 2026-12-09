const app = require('./app');
const { port } = require('./config/env');
const { close: closeDeviceTaskQueue } = require('./services/deviceTaskService');

const server = app.listen(port, () => {
  console.log(`Servidor a correr na porta ${port}`);
});

const shutdown = async (signal) => {
  console.log(`${signal} recebido, a encerrar...`);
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