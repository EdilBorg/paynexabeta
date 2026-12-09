const { createRedisDeviceTaskQueue } = require('./redisDeviceTaskQueue');

let queue = null;

function getQueue() {
  if (!queue) {
    queue = createRedisDeviceTaskQueue();
  }
  return queue;
}

function getQueueInstance() {
  return queue;
}

async function enqueue(input) {
  return getQueue().enqueue(input);
}

async function claimNext(input) {
  return getQueue().claimNext(input);
}

async function receive(input) {
  return getQueue().receive(input);
}

async function complete(input) {
  return getQueue().complete(input);
}

async function fail(input) {
  return getQueue().fail(input);
}

async function renew(input) {
  return getQueue().renew(input);
}

async function recoverExpired() {
  return getQueue().recoverExpired();
}

async function drainRecovered() {
  return getQueue().drainRecovered();
}

async function health() {
  return getQueue().health();
}

async function close() {
  if (queue) {
    await queue.close();
    queue = null;
  }
}

async function deleteTasksForOperation(operationId, ownerId) {
  return getQueue().deleteTasksForOperation(operationId, ownerId);
}

module.exports = {
  enqueue,
  claimNext,
  receive,
  complete,
  fail,
  renew,
  recoverExpired,
  drainRecovered,
  health,
  close,
  deleteTasksForOperation,
  getQueueInstance
};