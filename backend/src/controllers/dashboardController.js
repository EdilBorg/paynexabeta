const { getConfig, getCounters, updatePhoneNumber } = require('../repositories/configRepository');
const { listFailureReports } = require('../services/failureReportService');

async function dashboard(req, res) {
  const config = await getConfig();
  const counters = await getCounters();
  const failureReports = await listFailureReports({ limit: 10 });

  res.json({
    success: true,
    phone_number: config?.phone_number || null,
    messages_processed: counters?.messages_processed || 0,
    failure_reports: counters?.failure_reports || 0,
    recent_failures: failureReports
  });
}

async function updatePhone(req, res) {
  const { phone_number } = req.body;
  if (!phone_number || typeof phone_number !== 'string' || phone_number.trim().length === 0) {
    return res.status(400).json({ success: false, error: 'Número de telefone é obrigatório.' });
  }
  if (phone_number.length > 50) {
    return res.status(400).json({ success: false, error: 'Número de telefone demasiado longo.' });
  }
  if (!/^[\d\s+\-()]{5,50}$/.test(phone_number)) {
    return res.status(400).json({ success: false, error: 'Formato de número inválido.' });
  }

  const updated = await updatePhoneNumber(phone_number.trim());
  res.json({ success: true, phone_number: updated?.phone_number || phone_number.trim(), message: 'Número atualizado.' });
}

module.exports = { dashboard, updatePhone };