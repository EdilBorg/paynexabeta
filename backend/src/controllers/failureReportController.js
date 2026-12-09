const { receiveFailureReport, listFailureReports } = require('../services/failureReportService');

async function receive(req, res) {
  const { operationId, deviceId, taskId, taskType, errorCode, errorMessage } = req.body;
  if (!deviceId) {
    return res.status(400).json({ success: false, error: 'deviceId é obrigatório.' });
  }

  const result = await receiveFailureReport({ operationId, deviceId, taskId, taskType, errorCode, errorMessage });
  res.json(result);
}

async function list(req, res) {
  const reports = await listFailureReports(req.query);
  res.json({ success: true, reports });
}

module.exports = { receive, list };