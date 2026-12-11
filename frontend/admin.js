(() => {
  'use strict';
  const API_URL = 'https://dichackaton2026back.onrender.com';
  const TOKEN_KEY = 'ips-admin-token';
  const loginPanel = document.getElementById('login-panel');
  const contactsPanel = document.getElementById('contacts-panel');
  const loginForm = document.getElementById('login-form');
  const loginStatus = document.getElementById('login-status');
  const contactsStatus = document.getElementById('contacts-status');
  const contactsBody = document.getElementById('contacts-body');
  const loginButton = document.getElementById('login-button');
  const columns = ['created_at', 'nombre', 'sede', 'tipo_paciente', 'servicio', 'mensaje', 'origen'];

  function showStatus(element, message, isError) {
    element.textContent = message;
    element.classList.toggle('error', isError);
  }

  async function responseMessage(response, fallback) {
    try {
      const body = await response.json();
      return typeof body.detail === 'string' ? body.detail : fallback;
    } catch {
      return fallback;
    }
  }

  function formatDate(value) {
    if (!value) return '';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString('es-CO');
  }

  function renderContacts(contacts) {
    contactsBody.replaceChildren();
    contacts.forEach(contact => {
      const row = document.createElement('tr');
      columns.forEach(column => {
        const cell = document.createElement('td');
        const value = column === 'created_at' ? formatDate(contact[column]) : contact[column];
        cell.textContent = value == null ? '' : String(value);
        row.appendChild(cell);
      });
      contactsBody.appendChild(row);
    });
  }

  async function loadContacts(token) {
    showStatus(contactsStatus, 'Cargando mensajes…', false);
    const response = await fetch(`${API_URL}/api/contactos`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (response.status === 401) {
      sessionStorage.removeItem(TOKEN_KEY);
      throw new Error('La sesión venció. Inicia sesión nuevamente.');
    }
    if (!response.ok) {
      throw new Error(await responseMessage(response, 'No se pudieron cargar los mensajes.'));
    }
    const result = await response.json();
    if (!Array.isArray(result.contactos)) {
      throw new Error('El servidor devolvió un formato de contactos inesperado.');
    }
    renderContacts(result.contactos);
    showStatus(contactsStatus, `${result.total} mensaje${result.total === 1 ? '' : 's'}.`, false);
  }

  async function openAdmin(token) {
    loginPanel.hidden = true;
    contactsPanel.hidden = false;
    try {
      await loadContacts(token);
    } catch (error) {
      contactsPanel.hidden = true;
      loginPanel.hidden = false;
      showStatus(loginStatus, error.message || 'No se pudo conectar con el servidor.', true);
    }
  }

  loginForm.addEventListener('submit', async event => {
    event.preventDefault();
    showStatus(loginStatus, '', false);
    loginButton.disabled = true;
    const formData = new FormData(loginForm);
    try {
      const response = await fetch(`${API_URL}/api/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: formData.get('username'),
          password: formData.get('password')
        })
      });
      if (!response.ok) {
        throw new Error(await responseMessage(response, 'No fue posible iniciar sesión.'));
      }
      const result = await response.json();
      if (typeof result.access_token !== 'string' || !result.access_token) {
        throw new Error('El servidor no devolvió una sesión válida.');
      }
      sessionStorage.setItem(TOKEN_KEY, result.access_token);
      loginForm.reset();
      await openAdmin(result.access_token);
    } catch (error) {
      showStatus(loginStatus, error.message || 'No se pudo conectar con el servidor.', true);
    } finally {
      loginButton.disabled = false;
    }
  });

  document.getElementById('logout-button').addEventListener('click', () => {
    sessionStorage.removeItem(TOKEN_KEY);
    contactsBody.replaceChildren();
    contactsPanel.hidden = true;
    loginPanel.hidden = false;
    loginForm.reset();
    document.getElementById('username').focus();
    showStatus(loginStatus, 'Sesión cerrada.', false);
  });

  const token = sessionStorage.getItem(TOKEN_KEY);
  if (token) openAdmin(token);
})();
