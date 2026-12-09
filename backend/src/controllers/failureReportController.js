const { receiveFailureReport, listFailureReports } = require('../services/failureReportService');

async function receive(req, res) {
  const { operationId, taskId, taskType, errorCode, errorMessage } = req.body;
  const deviceId = req.device?.deviceId;

  if (!deviceId) {
    return res.status(400).json({ success: false, error: 'Dispositivo não autenticado.' });
  }

  const result = await receiveFailureReport({ operationId, deviceId, taskId, taskType, errorCode, errorMessage });
  res.json(result);
}

async function list(req, res) {
  const reports = await listFailureReports(req.query);
  res.json({ success: true, reports });
}

module.exports = { receive, list };