const crypto = require('node:crypto');
const { nodeEnv } = require('../config/env');

const DEVICE_SECRET = process.env.DEVICE_SECRET || '';
const DEVICE_ID = process.env.DEVICE_ID || '00000000-0000-0000-0000-000000000001';

function hashSecret(secret) {
  return crypto.createHash('sha256').update(secret).digest('hex');
}

async function validateDevice(deviceId, deviceSecret) {
  if (!deviceId || !deviceSecret) return null;

  if (deviceId !== DEVICE_ID) {
    if (nodeEnv !== 'production') {
      console.warn(`[DEVICE_AUTH] Device ID ${deviceId} não corresponde ao configurado, a permitir em dev`);
    } else {
      return null;
    }
  }

  const expectedHash = hashSecret(DEVICE_SECRET);
  const providedHash = hashSecret(deviceSecret);

  if (!crypto.timingSafeEqual(Buffer.from(expectedHash), Buffer.from(providedHash))) {
    return null;
  }

  return { deviceId: DEVICE_ID, allowed: true };
}

async function requireDeviceAuth(req, res, next) {
  const deviceId = req.headers['x-device-id'];
  const deviceSecret = req.headers['x-device-secret'];

  const device = await validateDevice(deviceId, deviceSecret);
  if (!device) {
    return res.status(401).json({ success: false, error: 'Dispositivo não autorizado' });
  }

  req.device = device;
  next();
}

module.exports = { requireDeviceAuth, validateDevice };