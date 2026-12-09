const { calculateOutboxRetryDelayMs } = require('../domain/integrationOperationContracts');

async function dispatchOutboxRecord({ row, integrationOperationRepository, enqueueTask }) {
  const payload = {
    taskId: row.task_id,
    ownerId: row.owner_id,
    deviceId: row.device_id,
    operationId: row.operation_id,
    taskType: row.task_type,
    instruction: row.payload?.instruction || {},
    maxAttempts: 5
  };

  try {
    await enqueueTask(payload);
    return { dispatched: true };
  } catch (error) {
    return { dispatched: false, error };
  }
}

async function recordOutboxFailure(integrationOperationRepository, row, error) {
  const retryDelayMs = calculateOutboxRetryDelayMs(row.attempts + 1);
  await integrationOperationRepository.markOutboxFailed({
    outboxId: row.id,
    errorMessage: error?.message || 'DISPATCH_FAILED',
    retryDelayMs
  });
}

module.exports = { dispatchOutboxRecord, recordOutboxFailure };