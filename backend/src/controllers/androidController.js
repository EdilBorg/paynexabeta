const { deviceTaskService } = require('../services/deviceTaskService');

async function claimNext(req, res) {
  const { deviceId } = req.device;
  const task = await deviceTaskService.claimNext({ ownerId: 1, deviceId });
  if (!task) {
    return res.json({ success: true, task: null, message: 'Nenhuma tarefa disponível' });
  }
  res.json({ success: true, task });
}

async function receive(req, res) {
  const { deviceId } = req.device;
  const { taskId, leaseId } = req.body;
  if (!taskId || !leaseId) {
    return res.status(400).json({ success: false, error: 'taskId e leaseId são obrigatórios' });
  }
  const result = await deviceTaskService.receive({ taskId, ownerId: 1, deviceId, leaseId });
  res.json({ success: true, task: result });
}

async function renew(req, res) {
  const { deviceId } = req.device;
  const { taskId, leaseId } = req.body;
  if (!taskId || !leaseId) {
    return res.status(400).json({ success: false, error: 'taskId e leaseId são obrigatórios' });
  }
  const result = await deviceTaskService.renew({ taskId, ownerId: 1, deviceId, leaseId });
  res.json({ success: true, task: result });
}

async function complete(req, res) {
  const { deviceId } = req.device;
  const { taskId, leaseId, result } = req.body;
  if (!taskId || !leaseId) {
    return res.status(400).json({ success: false, error: 'taskId e leaseId são obrigatórios' });
  }
  const taskResult = await deviceTaskService.complete({ taskId, ownerId: 1, deviceId, leaseId, result: result || {} });
  res.json({ success: true, task: taskResult });
}

async function fail(req, res) {
  const { deviceId } = req.device;
  const { taskId, leaseId, failureClass, reasonCode } = req.body;
  if (!taskId || !leaseId || !failureClass) {
    return res.status(400).json({ success: false, error: 'taskId, leaseId e failureClass são obrigatórios' });
  }
  const taskResult = await deviceTaskService.fail({ taskId, ownerId: 1, deviceId, leaseId, failureClass, reasonCode });
  res.json({ success: true, task: taskResult.task, retryScheduled: taskResult.retryScheduled });
}

async function health(req, res) {
  const healthy = await deviceTaskService.health();
  res.json({ success: true, healthy, redis: healthy ? 'connected' : 'disconnected' });
}

async function publicHealth(req, res) {
  const healthy = await deviceTaskService.health();
  res.json({ success: true, healthy, redis: healthy ? 'connected' : 'disconnected' });
}

module.exports = { claimNext, receive, renew, complete, fail, health, publicHealth };