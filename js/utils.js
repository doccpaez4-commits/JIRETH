// =====================================================
// JIRETH J.C. — Utilidades Compartidas
// =====================================================

/* ─── IDs únicos ─────────────────────────────────── */
function uid() {
  return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

/* ─── Formateo de números ─────────────────────────── */
function formatCurrency(value) {
  if (value === null || value === undefined || isNaN(value)) return '$0';
  return '$' + Number(value).toLocaleString('es-CO', { maximumFractionDigits: 0 });
}

function formatPercent(value, decimals = 1) {
  if (isNaN(value)) return '0%';
  return Number(value).toFixed(decimals) + '%';
}

/* ─── Formateo de fechas ─────────────────────────── */
function formatDate(dateInput) {
  if (!dateInput) return '—';
  const d = dateInput.toDate ? dateInput.toDate() : new Date(dateInput);
  return d.toLocaleDateString('es-CO', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function formatDateTime(dateInput) {
  if (!dateInput) return '—';
  const d = dateInput.toDate ? dateInput.toDate() : new Date(dateInput);
  return d.toLocaleString('es-CO', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit'
  });
}

function formatTime(dateInput) {
  if (!dateInput) return '—';
  const d = dateInput.toDate ? dateInput.toDate() : new Date(dateInput);
  return d.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' });
}

function todayString() {
  return new Date().toISOString().split('T')[0];
}

function monthName(monthIndex) {
  const months = ['Enero','Febrero','Marzo','Abril','Mayo','Junio',
                  'Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
  return months[monthIndex] || '';
}

/* ─── Toast Notifications ──────────────────────────── */
function showToast(message, type = 'info', duration = 3500) {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const icons = { success: '✅', error: '❌', warning: '⚠️', info: 'ℹ️' };
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `
    <span>${icons[type] || icons.info} ${message}</span>
    <button onclick="this.parentElement.remove()" style="background:none;border:none;cursor:pointer;color:inherit;margin-left:8px;font-size:0.9rem">✕</button>
  `;
  container.appendChild(toast);
  setTimeout(() => { toast.style.animation='slideOut 0.3s ease forwards'; setTimeout(() => toast.remove(), 300); }, duration);
  return toast;
}

function removeToast(toast) {
  if (!toast || !toast.parentElement) return;
  toast.classList.add('hiding');
  setTimeout(() => toast.remove(), 300);
}

/* ─── Modal ────────────────────────────────────────── */
function openModal(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) modal.classList.remove('hidden');
}

function closeModal(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) modal.classList.add('hidden');
}

// Cerrar modal al hacer click en el overlay
document.addEventListener('click', (e) => {
  if (e.target.classList.contains('modal-overlay')) {
    e.target.classList.add('hidden');
  }
});

/* ─── Loading ─────────────────────────────────────── */
function showLoading() {
  const overlay = document.getElementById('loading-overlay');
  if (overlay) overlay.classList.remove('hidden');
}

function hideLoading() {
  const overlay = document.getElementById('loading-overlay');
  if (overlay) overlay.classList.add('hidden');
}

/* ─── Navegación (Sidebar) ────────────────────────── */
function navigateTo(sectionId) {
  // Ocultar todas las secciones
  document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
  // Quitar active de nav items
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));

  // Mostrar sección seleccionada
  const section = document.getElementById(sectionId);
  if (section) section.classList.add('active');

  // Marcar nav item activo
  const navItem = document.querySelector(`.nav-item[data-section="${sectionId}"]`);
  if (navItem) navItem.classList.add('active');

  // Actualizar título del top bar
  const titles = {
    'pos-section':       '🛒 Punto de Venta',
    'purchases-section': '📦 Compras del Día',
    'inventory-section': '📋 Inventario',
    'reports-section':   '📊 Reportes & KPIs',
    'admin-section':     '⚙️ Administración',
  };
  const titleEl = document.getElementById('page-title');
  if (titleEl) titleEl.textContent = titles[sectionId] || 'Sistema Jireth J.C.';
}

/* ─── Exportar CSV ────────────────────────────────── */
function exportCSV(content, filename) {
  const BOM = '\uFEFF'; // Para soporte de tildes en Excel
  const blob = new Blob([BOM + content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/* ─── Reloj en tiempo real ─────────────────────────── */
function startClock() {
  const clockEl = document.getElementById('datetime-display');
  if (!clockEl) return;
  function tick() {
    const now = new Date();
    const dateStr = now.toLocaleDateString('es-CO', {
      weekday: 'short', day: '2-digit', month: 'short', year: 'numeric'
    });
    const timeStr = now.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' });
    clockEl.textContent = `${dateStr} — ${timeStr}`;
  }
  tick();
  setInterval(tick, 30000);
}

/* ─── Sanitizar texto (seguridad) ─────────────────── */
function sanitize(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/* ─── Confirmar acción peligrosa ───────────────────── */
function confirmAction(message) {
  return new Promise((resolve) => {
    const overlay = document.getElementById('confirm-modal');
    if (!overlay) {
      resolve(window.confirm(message));
      return;
    }
    const textEl = document.getElementById('confirm-modal-text');
    const btnYes = document.getElementById('confirm-modal-btn-yes');
    const btnNo = document.getElementById('confirm-modal-btn-no');

    textEl.textContent = message;
    overlay.classList.remove('hidden');

    const cleanUp = () => {
      overlay.classList.add('hidden');
      document.getElementById('confirm-modal-btn-yes').replaceWith(btnYes.cloneNode(true));
      document.getElementById('confirm-modal-btn-no').replaceWith(btnNo.cloneNode(true));
    };

    document.getElementById('confirm-modal-btn-yes').addEventListener('click', () => { cleanUp(); resolve(true); });
    document.getElementById('confirm-modal-btn-no').addEventListener('click', () => { cleanUp(); resolve(false); });
  });
}

/* ─── Íconos por categoría ────────────────────────── */
function categoryEmoji(category) {
  const map = {
    'Sopas': '🥣',
    'Secos': '🍽️',
    'Desayunos': '🍳',
    'Bebidas': '🥤',
    'Tintos': '☕',
    'Gaseosas': '🥤',
    'Otros': '🍴',
  };
  return map[category] || '🍴';
}

/* ─── Badge de estado de compra ─────────────────────── */
function purchaseStatusBadge(status) {
  const map = {
    'Pagado':           '<span class="badge badge-success">✅ Pagado</span>',
    'Pendiente de pago':'<span class="badge badge-danger">⏳ Pendiente</span>',
    'Pago parcial':     '<span class="badge badge-warning">⚡ Parcial</span>',
  };
  return map[status] || `<span class="badge badge-info">${sanitize(status)}</span>`;
}
