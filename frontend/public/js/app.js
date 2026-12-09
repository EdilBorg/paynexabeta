const API_BASE = '/api';

function showNotice(elementId, message, type = 'info') {
  const el = document.getElementById(elementId);
  el.textContent = message;
  el.className = `notice ${type}`;
  el.hidden = false;
  setTimeout(() => { el.hidden = true; }, 5000);
}

function hideNotice(elementId) {
  const el = document.getElementById(elementId);
  el.hidden = true;
}

function setLoading(loading) {
  document.getElementById('loading-state').hidden = !loading;
}

function showAuthView() {
  document.getElementById('auth-view').hidden = false;
  document.getElementById('app-view').hidden = true;
}

function showAppView() {
  document.getElementById('auth-view').hidden = true;
  document.getElementById('app-view').hidden = false;
}

async function apiRequest(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...options.headers };
  const res = await fetch(`${API_BASE}${path}`, { ...options, headers, credentials: 'include' });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Erro ${res.status}`);
  return data;
}

async function checkAuth() {
  try {
    const data = await apiRequest('/auth/me');
    return data.user;
  } catch {
    return null;
  }
}

async function handleLogin(e) {
  e.preventDefault();
  const form = e.target;
  const username = form.username.value.trim();
  const password = form.password.value;
  const submitBtn = form.querySelector('button[type="submit"]');

  submitBtn.disabled = true;
  submitBtn.textContent = 'A entrar...';
  hideNotice('notice');

  try {
    await apiRequest('/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) });
    const user = await checkAuth();
    if (user) {
      showNotice('notice', 'Login efetuado com sucesso!', 'success');
      setTimeout(() => { showAppView(); loadDashboard(); }, 500);
    } else {
      throw new Error('Falha ao obter utilizador após login');
    }
  } catch (err) {
    showNotice('notice', err.message, 'error');
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Entrar';
  }
}

async function handleLogout() {
  try {
    await apiRequest('/auth/logout', { method: 'POST' });
    showAuthView();
  } catch (err) {
    showNotice('app-notice', err.message, 'error');
  }
}

async function loadDashboard() {
  setLoading(true);
  try {
    const [data, androidHealth] = await Promise.all([
      apiRequest('/dashboard'),
      apiRequest('/android/health/public').catch(() => ({ healthy: false }))
    ]);
    document.getElementById('metric-messages').textContent = data.messages_processed?.toLocaleString() || '0';
    document.getElementById('metric-failures').textContent = data.failure_reports?.toLocaleString() || '0';
    document.getElementById('phone-number').value = data.phone_number || '';
    updateAndroidStatus(androidHealth);
  } catch (err) {
    showNotice('app-notice', err.message, 'error');
  } finally {
    setLoading(false);
  }
}

function updateAndroidStatus(health) {
  const dot = document.getElementById('android-dot');
  const text = document.getElementById('android-text');
  dot.classList.remove('connected', 'error', 'warning');
  if (health.healthy) {
    dot.classList.add('connected');
    text.textContent = 'Redis disponível — Ligação Android não confirmada';
  } else {
    dot.classList.add('error');
    text.textContent = 'Redis indisponível — comunicação falhará';
  }
}

async function handlePhoneUpdate(e) {
  e.preventDefault();
  const form = e.target;
  const phone = form.phone_number.value.trim();
  const submitBtn = form.querySelector('button[type="submit"]');
  const msgEl = document.getElementById('phone-message');

  submitBtn.disabled = true;
  submitBtn.textContent = 'A guardar...';
  msgEl.hidden = true;

  try {
    const data = await apiRequest('/dashboard/phone', { method: 'POST', body: JSON.stringify({ phone_number: phone }) });
    form.phone_number.value = data.phone_number;
    msgEl.textContent = data.message;
    msgEl.className = 'field-hint success';
    msgEl.hidden = false;
  } catch (err) {
    msgEl.textContent = err.message;
    msgEl.className = 'field-hint error';
    msgEl.hidden = false;
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Guardar';
  }
}

document.addEventListener('DOMContentLoaded', async () => {
  const loginForm = document.getElementById('login-form');
  const logoutButton = document.getElementById('logout-button');
  const refreshButton = document.getElementById('refresh-dashboard');
  const phoneForm = document.getElementById('phone-form');

  loginForm.addEventListener('submit', handleLogin);
  logoutButton.addEventListener('click', handleLogout);
  refreshButton.addEventListener('click', loadDashboard);
  phoneForm.addEventListener('submit', handlePhoneUpdate);

  const user = await checkAuth();
  if (user) {
    showAppView();
    await loadDashboard();
  } else {
    showAuthView();
  }
});