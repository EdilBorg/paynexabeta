const bcrypt = require('bcryptjs');
const { getConfig, updateAuth } = require('../repositories/configRepository');
const { createSession, setSessionCookie, clearSessionCookie, validateSession, deleteSession } = require('../middleware/auth');

async function login(req, res) {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ success: false, error: 'Utilizador e senha são obrigatórios.' });
  }

  const config = await getConfig();
  if (!config) {
    return res.status(500).json({ success: false, error: 'Configuração não encontrada.' });
  }

  if (username !== config.auth_username) {
    return res.status(401).json({ success: false, error: 'Credenciais inválidas.' });
  }

  const valid = await bcrypt.compare(password, config.auth_password_hash);
  if (!valid) {
    return res.status(401).json({ success: false, error: 'Credenciais inválidas.' });
  }

  const { token, expiresAt } = await createSession(1);
  setSessionCookie(res, token, expiresAt);

  res.json({ success: true, message: 'Login efetuado com sucesso.', user: { username: config.auth_username } });
}

async function logout(req, res) {
  const token = req.cookies?.[require('../middleware/auth').SESSION_COOKIE_NAME];
  if (token) {
    await deleteSession(token);
  }
  clearSessionCookie(res);
  res.json({ success: true, message: 'Sessão terminada.' });
}

async function me(req, res) {
  const config = await getConfig();
  res.json({ success: true, user: { username: config?.auth_username } });
}

async function changePassword(req, res) {
  const { currentPassword, newPassword } = req.body;
  if (!currentPassword || !newPassword) {
    return res.status(400).json({ success: false, error: 'Senha atual e nova senha são obrigatórias.' });
  }
  if (newPassword.length < 8) {
    return res.status(400).json({ success: false, error: 'A nova senha deve ter pelo menos 8 caracteres.' });
  }

  const config = await getConfig();
  const valid = await bcrypt.compare(currentPassword, config.auth_password_hash);
  if (!valid) {
    return res.status(401).json({ success: false, error: 'Senha atual incorreta.' });
  }

  const newHash = await bcrypt.hash(newPassword, 10);
  await updateAuth(config.auth_username, newHash);
  res.json({ success: true, message: 'Senha atualizada com sucesso.' });
}

module.exports = { login, logout, me, changePassword };