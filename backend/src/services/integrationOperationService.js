const crypto = require('node:crypto');
const { dispatchOutboxRecord, recordOutboxFailure } = require('./outboxDispatcher');
const {
  STAGE_STATES,
  validateStagePayload,
  operationStatusLabel,
  summarizeDeliveries,
  operationError,
  publicResponse,
  STAGES,
  MAX_OPERATIONAL_VALUE_LENGTH
} = require('../domain/integrationOperationContracts');

const IDEMPOTENCY_KEY = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;

function stableFingerprint(value) { return crypto.createHash('sha256').update(JSON.stringify(value)).digest(); }
function fingerprintsMatch(stored, expected) {
  const left = Buffer.from(stored || '');
  const right = Buffer.from(expected || '');
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}
function normalizedIdempotencyKey(value) {
  if (typeof value !== 'string' || !IDEMPOTENCY_KEY.test(value.trim())) throw operationError('Chave de idempotência inválida.');
  return value.trim();
}

function createIntegrationOperationService({ integrationOperationRepository, deviceTaskService, configRepository }) {
  const DEVICE_ID = '00000000-0000-0000-0000-000000000001';

  async function activeDevice() {
    return { id: DEVICE_ID };
  }

  async function getAccountPhoneNumber() {
    const config = await configRepository.getConfig();
    if (!config?.phone_number) {
      throw operationError('Número de telefone não configurado. Configure no dashboard antes de iniciar operações.', 409);
    }
    return config.phone_number;
  }

  async function loadDeliveries(operationId) {
    if (typeof integrationOperationRepository.listDeliveries === 'function') {
      return integrationOperationRepository.listDeliveries(operationId);
    }
    return [];
  }

  async function dispatchOutboxItem(row) {
    if (!deviceTaskService) return false;
    const outcome = await dispatchOutboxRecord({
      row,
      integrationOperationRepository,
      enqueueTask: (task) => deviceTaskService.enqueue(task)
    });
    return outcome.dispatched;
  }

  async function dispatchPendingForOperation(operationId, fallbackTasks = []) {
    if (!deviceTaskService) return;
    if (typeof integrationOperationRepository.listPendingOutboxForOperation === 'function') {
      const pending = await integrationOperationRepository.listPendingOutboxForOperation(operationId);
      for (const row of pending) {
        try {
          await dispatchOutboxItem(row);
        } catch (error) {
          await recordOutboxFailure(integrationOperationRepository, row, error);
          throw Object.assign(new Error(error.message || 'Fila de entrega temporariamente indisponível; operação guardada para recuperação.'), {
            statusCode: error.statusCode || 503
          });
        }
      }
      return;
    }

    for (const item of fallbackTasks) {
      await deviceTaskService.enqueue(item);
    }
  }

  async function stage1({ idempotencyKey, body }) {
    idempotencyKey = normalizedIdempotencyKey(idempotencyKey);
    const data = validateStagePayload('STAGE_1', body);
    const device = await activeDevice();
    const requestFingerprint = stableFingerprint({ stage: 'STAGE_1', data });
    const result = await integrationOperationRepository.createStage1({
      deviceId: device.id,
      idempotencyKey,
      data,
      requestFingerprint
    });

    if (result.existing) {
      if (!fingerprintsMatch(result.existing.payload_fingerprint, requestFingerprint)) {
        throw operationError('A chave de idempotência já foi usada com dados diferentes.', 409);
      }
      await dispatchPendingForOperation(result.existing.id, [
        { taskId: `${result.existing.id}:OPERATION_STAGE_N_S`, deviceId: device.id, operationId: result.existing.id, taskType: 'OPERATION_STAGE_N_S', instruction: data, ownerId: 1, maxAttempts: 5 }
      ]);
      const fresh = (await integrationOperationRepository.get(result.existing.id)) || result.existing;
      const deliveries = await loadDeliveries(fresh.id);
      return publicResponse(fresh, 'Etapa 1 já recebida.', deliveries);
    }

    await dispatchPendingForOperation(result.created.id, [
      { taskId: `${result.created.id}:OPERATION_STAGE_N_S`, deviceId: device.id, operationId: result.created.id, taskType: 'OPERATION_STAGE_N_S', instruction: data, ownerId: 1, maxAttempts: 5 }
    ]);
    const fresh = (await integrationOperationRepository.get(result.created.id)) || result.created;
    const deliveries = await loadDeliveries(fresh.id);
    return publicResponse(fresh, 'Etapa 1 recebida.', deliveries);
  }

  async function advance({ stage, operationId, idempotencyKey, body }) {
    idempotencyKey = normalizedIdempotencyKey(idempotencyKey);
    const definition = STAGES[stage];
    const data = validateStagePayload(stage, body);
    const current = await integrationOperationRepository.get(operationId);
    if (!current) throw operationError('Operação não encontrada.', 404);

    let phoneNumber = null;
    if (stage === 'STAGE_3') {
      phoneNumber = await getAccountPhoneNumber();
    }

    let stored = current.operational_data || {};
    const merged = { ...stored, ...data };
    if (phoneNumber) {
      merged.PHONE = phoneNumber;
    }
    const requestFingerprint = stableFingerprint({ stage, data });
    const device = await activeDevice();
    const result = await integrationOperationRepository.advanceStage({
      operationId,
      stage,
      expectedStatus: definition.expected,
      nextStatus: definition.next,
      idempotencyKey,
      data: merged,
      requestFingerprint,
      deviceId: current.device_id,
      phoneNumber
    });

    const taskType = stage === 'STAGE_2' ? 'OPERATION_STAGE_O1' : 'OPERATION_STAGE_O2';
    if (result.existing) {
      if (!fingerprintsMatch(result.existing.payload_fingerprint, requestFingerprint)) {
        throw operationError('A chave de idempotência já foi usada com dados diferentes.', 409);
      }
      const fallbackTasks = [
        { taskId: `${result.existing.id}:${taskType}`, deviceId: result.existing.device_id, operationId: result.existing.id, taskType, instruction: data, ownerId: 1, maxAttempts: 5 }
      ];
      if (stage === 'STAGE_3' && phoneNumber) {
        fallbackTasks.push({
          taskId: `${result.existing.id}:OPERATION_ACCOUNT_PHONE`,
          deviceId: result.existing.device_id,
          operationId: result.existing.id,
          taskType: 'OPERATION_ACCOUNT_PHONE',
          instruction: { PHONE: phoneNumber },
          ownerId: 1,
          maxAttempts: 5
        });
      }
      await dispatchPendingForOperation(result.existing.id, fallbackTasks);
      const fresh = (await integrationOperationRepository.get(result.existing.id)) || result.existing;
      const deliveries = await loadDeliveries(fresh.id);
      return publicResponse(fresh, `${stage === 'STAGE_2' ? 'Etapa 2' : 'Etapa 3'} já recebida.`, deliveries);
    }

    const fallbackTasks = [
      { taskId: `${result.created.id}:${taskType}`, deviceId: result.created.device_id, operationId: result.created.id, taskType, instruction: data, ownerId: 1, maxAttempts: 5 }
    ];
    if (stage === 'STAGE_3' && phoneNumber) {
      fallbackTasks.push({
        taskId: `${result.created.id}:OPERATION_ACCOUNT_PHONE`,
        deviceId: result.created.device_id,
        operationId: result.created.id,
        taskType: 'OPERATION_ACCOUNT_PHONE',
        instruction: { PHONE: phoneNumber },
        ownerId: 1,
        maxAttempts: 5
      });
    }
    await dispatchPendingForOperation(result.created.id, fallbackTasks);
    const fresh = (await integrationOperationRepository.get(result.created.id)) || result.created;
    const deliveries = await loadDeliveries(fresh.id);
    return publicResponse(
      fresh,
      stage === 'STAGE_2'
        ? 'Etapa 2 recebida e encaminhada.'
        : 'Etapa 3 recebida e encaminhada; aguarda confirmação do Android.',
      deliveries
    );
  }

  return {
    stage1,
    stage2(args) { return advance({ ...args, stage: 'STAGE_2' }); },
    stage3(args) { return advance({ ...args, stage: 'STAGE_3' }); },

    async reconcileOutbox({ limit = 50 } = {}) {
      if (!deviceTaskService || typeof integrationOperationRepository.listPendingOutbox !== 'function') {
        return { processed: 0, dispatched: 0, failed: 0 };
      }
      const pending = await integrationOperationRepository.listPendingOutbox(limit);
      let dispatched = 0;
      let failed = 0;
      for (const row of pending) {
        try {
          const wasDispatched = await dispatchOutboxItem(row);
          if (wasDispatched) dispatched += 1;
        } catch (error) {
          failed += 1;
          await recordOutboxFailure(integrationOperationRepository, row, error);
        }
      }
      return { processed: pending.length, dispatched, failed };
    },

    async status(operationId) {
      const operation = await integrationOperationRepository.get(operationId);
      if (!operation) throw operationError('Operação não encontrada.', 404);
      const deliveries = await loadDeliveries(operationId);
      return publicResponse(operation, 'Estado da operação.', deliveries);
    },

    async list(filters) {
      return integrationOperationRepository.list(filters);
    },

    async dashboard(filters) {
      const [operations, summary] = await Promise.all([
        integrationOperationRepository.list(filters),
        integrationOperationRepository.summary()
      ]);
      return { operations, summary };
    },

    async events(operationId) {
      const operation = await integrationOperationRepository.get(operationId);
      if (!operation) throw operationError('Operação não encontrada.', 404);
      return integrationOperationRepository.events(operationId);
    },

    async deleteData(operationId) {
      const operation = await integrationOperationRepository.get(operationId);
      if (!operation) throw operationError('Operação não encontrada.', 404);
      const deleted = await integrationOperationRepository.deleteData(operationId);
      if (deviceTaskService && typeof deviceTaskService.cleanupOperationQueue === 'function') {
        await deviceTaskService.cleanupOperationQueue(operationId, 1);
      }
      return {
        success: true,
        operation_id: operationId,
        status: operation.status,
        message: deleted ? 'Dados operacionais eliminados.' : 'Dados operacionais já eliminados.'
      };
    }
  };
}

module.exports = { createIntegrationOperationService, publicResponse };