const TASK_STATES = Object.freeze({
  AVAILABLE: 'AVAILABLE',
  CLAIMED: 'CLAIMED',
  RECEIVED: 'RECEIVED',
  COMPLETED: 'COMPLETED',
  FAILED: 'FAILED'
});

const FAILURE_CLASSES = Object.freeze({
  TRANSIENT: 'TRANSIENT',
  DEFINITIVE: 'DEFINITIVE'
});

function taskError(message, statusCode = 400) { return Object.assign(new Error(message), { statusCode }); }

function validateTaskInput(input = {}) {
  if (!input || typeof input !== 'object') throw taskError('Payload da tarefa inválido.');
  const required = ['taskId', 'ownerId', 'deviceId', 'operationId', 'taskType', 'instruction'];
  for (const field of required) {
    if (!input[field]) throw taskError(`Campo obrigatório em falta: ${field}.`);
  }
  if (!['OPERATION_STAGE_N_S', 'OPERATION_STAGE_O1', 'OPERATION_STAGE_O2', 'OPERATION_ACCOUNT_PHONE'].includes(input.taskType)) {
    throw taskError('Tipo de tarefa inválido.');
  }
  return {
    taskId: input.taskId,
    ownerId: input.ownerId,
    deviceId: input.deviceId,
    operationId: input.operationId,
    taskType: input.taskType,
    instruction: input.instruction,
    maxAttempts: Number.isInteger(input.maxAttempts) && input.maxAttempts > 0 ? input.maxAttempts : 5
  };
}

function validateTaskResult(result = {}) {
  if (!result || typeof result !== 'object') throw taskError('Resultado da tarefa inválido.');
  return result;
}

function assertFailureClass(failureClass) {
  if (!Object.values(FAILURE_CLASSES).includes(failureClass)) {
    throw taskError('Classe de falha inválida.');
  }
}

function toTaskResponse(task) {
  return {
    taskId: task.id,
    ownerId: task.ownerId,
    deviceId: task.deviceId,
    operationId: task.operationId,
    taskType: task.taskType,
    status: task.status,
    attemptNumber: task.attemptNumber,
    leaseId: task.leaseId,
    availableAt: task.availableAt,
    instruction: task.instruction,
    result: task.result,
    maxAttempts: task.maxAttempts
  };
}

module.exports = {
  TASK_STATES,
  FAILURE_CLASSES,
  validateTaskInput,
  validateTaskResult,
  assertFailureClass,
  toTaskResponse,
  taskError
};