// =====================================================
// JIRETH J.C. — Módulo Compras del Día
// =====================================================

let purchasesData    = [];
let purchFilterStatus = 'Todas';
let purchUnsubscribe  = null;

const PURCHASE_CATEGORIES = [
  'Carne', 'Pollo', 'Salchicha / Embutidos', 'Cerdo',
  'Vegetales / Verduras', 'Frutas', 'Lácteos / Huevos',
  'Granos / Secos', 'Aceites / Condimentos', 'Bebidas',
  'Panadería / Arepas', 'Gas / Servicios', 'Aseo / Limpieza', 'Otros',
];

const PURCHASE_UNITS = ['kg', 'lbs', 'g', 'und', 'litros', 'docena', 'bulto', 'caja', 'tarro'];

// ─── Inicializar módulo ────────────────────────────
function initPurchases() {
  populatePurchaseForm();
  setDefaultPurchaseDate();
  subscribePurchases();
}

function setDefaultPurchaseDate() {
  const dateEl = document.getElementById('purchase-date');
  if (dateEl) dateEl.value = todayString();
}

function populatePurchaseForm() {
  const catSelect  = document.getElementById('purchase-category');
  const unitSelect = document.getElementById('purchase-unit');
  if (catSelect)  catSelect.innerHTML  = PURCHASE_CATEGORIES.map(c => `<option value="${c}">${c}</option>`).join('');
  if (unitSelect) unitSelect.innerHTML = PURCHASE_UNITS.map(u => `<option value="${u}">${u}</option>`).join('');
}

// ─── Suscripción Firestore ─────────────────────────
function subscribePurchases() {
  if (purchUnsubscribe) purchUnsubscribe();
  purchUnsubscribe = db.collection('purchases')
    .orderBy('date', 'desc')
    .onSnapshot(snapshot => {
      purchasesData = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      renderPurchasesTable();
      updatePurchasesSummary();
    }, err => {
      showToast('Error al cargar compras: ' + err.message, 'error');
    });
}

// ─── Toggle estado de pago parcial ────────────────
function togglePartialAmount() {
  const status = document.getElementById('purchase-status')?.value;
  const partialGroup = document.getElementById('partial-amount-group');
  if (partialGroup) partialGroup.style.display = status === 'Pago parcial' ? 'block' : 'none';
}

// ─── Registrar compra ──────────────────────────────
async function registerPurchase() {
  const date         = document.getElementById('purchase-date')?.value;
  const item         = document.getElementById('purchase-item')?.value.trim();
  const category     = document.getElementById('purchase-category')?.value;
  const supplier     = document.getElementById('purchase-supplier')?.value.trim();
  const quantity     = parseFloat(document.getElementById('purchase-qty')?.value) || null;
  const unit         = document.getElementById('purchase-unit')?.value || 'und';
  const totalCost    = parseFloat(document.getElementById('purchase-total-cost')?.value);
  const status       = document.getElementById('purchase-status')?.value || 'Pendiente de pago';
  const notes        = document.getElementById('purchase-notes')?.value?.trim() || '';

  let partialAmount = null;
  if (status === 'Pago parcial') {
    partialAmount = parseFloat(document.getElementById('purchase-partial-amount')?.value);
    if (isNaN(partialAmount) || partialAmount <= 0) {
      showToast('Ingresa un monto de pago parcial válido.', 'warning');
      return;
    }
    if (partialAmount >= totalCost) {
      showToast("El pago parcial no puede ser mayor o igual al total. Selecciona 'Pagado'.", 'warning');
      return;
    }
  }

  if (!date || !item || !category || isNaN(totalCost) || totalCost <= 0) {
    showToast('Completa Fecha, Producto, Categoría y Costo Total.', 'warning');
    return;
  }

  const purchaseData = {
    date:          date,
    item:          item,
    category:      category,
    supplier:      supplier || 'Sin especificar',
    quantity:      quantity,
    unit:          unit,
    totalCost:     totalCost,
    status:        status,
    partialAmount: partialAmount,
    notes:         notes,
    registeredBy:  currentUserName,
    registeredAt:  firebase.firestore.FieldValue.serverTimestamp(),
  };

  try {
    await db.collection('purchases').add(purchaseData);
    showToast(`Compra de "${item}" registrada por ${formatCurrency(totalCost)}`, 'success');
    clearPurchaseForm();
  } catch (err) {
    console.error('Error al registrar compra:', err);
    showToast('Error al guardar: ' + err.message, 'error');
  }
}

// ─── Limpiar formulario ────────────────────────────
function clearPurchaseForm() {
  ['purchase-item', 'purchase-supplier', 'purchase-qty', 'purchase-total-cost', 'purchase-notes', 'purchase-partial-amount'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });
  const statusEl = document.getElementById('purchase-status');
  if (statusEl) statusEl.value = 'Pendiente de pago';
  const catEl = document.getElementById('purchase-category');
  if (catEl) catEl.value = 'Carne';
  const unitEl = document.getElementById('purchase-unit');
  if (unitEl) unitEl.value = 'kg';
  document.getElementById('partial-amount-group').style.display = 'none';
  setDefaultPurchaseDate();
}

// ─── Cambiar estado (inline) ───────────────────────
async function updatePurchaseStatus(purchaseId, newStatus) {
  try {
    const update = { status: newStatus, updatedAt: firebase.firestore.FieldValue.serverTimestamp() };
    if (newStatus === 'Pagado') update.partialAmount = null;
    await db.collection('purchases').doc(purchaseId).update(update);
    showToast(`Estado actualizado a "${newStatus}"`, 'success');
  } catch (err) {
    showToast('Error: ' + err.message, 'error');
  }
}

// ─── Eliminar compra ───────────────────────────────
async function deletePurchase(purchaseId) {
  if (!isAdmin()) { showToast('Acción exclusiva para administradores', 'error'); return; }
  if (!(await confirmAction('¿Eliminar este registro de compra?'))) return;
  try {
    await db.collection('purchases').doc(purchaseId).delete();
    showToast('Compra eliminada.', 'warning');
  } catch (err) {
    showToast('Error al eliminar: ' + err.message, 'error');
  }
}

// ─── Filtrar por estado ────────────────────────────
function setPurchaseFilter(status) {
  purchFilterStatus = status;
  document.querySelectorAll('#purchases-filter-tabs .filter-tab').forEach(t => {
    t.classList.toggle('active', t.dataset.status === status);
  });
  renderPurchasesTable();
}

// ─── Renderizar tabla ──────────────────────────────
function renderPurchasesTable() {
  const tbody = document.getElementById('purchases-tbody');
  if (!tbody) return;

  let filtered = [...purchasesData];
  if (purchFilterStatus !== 'Todas') filtered = filtered.filter(p => p.status === purchFilterStatus);

  if (filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8">
      <div class="empty-state">
        <div class="empty-state-icon">📦</div>
        <div class="empty-state-title">Sin compras registradas</div>
        <div class="empty-state-text">Registra las compras del día usando el formulario de arriba.</div>
      </div></td></tr>`;
    return;
  }

  tbody.innerHTML = filtered.map(p => {
    const dateStr = p.date ? new Date(p.date + 'T00:00:00').toLocaleDateString('es-CO') : '—';
    const qtyStr  = p.quantity ? `${p.quantity} ${p.unit || ''}` : '—';
    const statusOptions = ['Pendiente de pago', 'Pagado', 'Pago parcial'].map(s =>
      `<option value="${s}" ${p.status === s ? 'selected' : ''}>${s}</option>`
    ).join('');

    return `
    <tr>
      <td><strong style="color:var(--text-primary)">${dateStr}</strong></td>
      <td>
        <div style="font-weight:600;color:var(--text-primary)">${sanitize(p.item)}</div>
        <div style="font-size:0.7rem;color:var(--text-muted)">${sanitize(p.category)}</div>
      </td>
      <td>
        <div style="font-weight:600">${sanitize(p.supplier)}</div>
      </td>
      <td>${sanitize(qtyStr)}</td>
      <td>${purchaseStatusBadge(p.status)}</td>
      <td>
        ${p.status === 'Pago parcial' && p.partialAmount
          ? `<span style="color:var(--warning-light)">${formatCurrency(p.partialAmount)}</span><br>
             <span style="font-size:0.7rem;color:var(--text-muted)">de ${formatCurrency(p.totalCost)}</span>`
          : formatCurrency(p.totalCost)}
      </td>
      <td>
        <select class="form-select" style="padding:5px 8px;font-size:0.78rem"
          onchange="updatePurchaseStatus('${p.id}', this.value)">
          ${statusOptions}
        </select>
      </td>
      <td>
        ${isAdmin() ? `<button class="btn btn-ghost btn-sm" style="color:var(--danger)" onclick="deletePurchase('${p.id}')">🗑</button>` : ''}
      </td>
    </tr>`;
  }).join('');
}

// ─── Summary del día ───────────────────────────────
function updatePurchasesSummary() {
  const today = todayString();
  const todayPurchases = purchasesData.filter(p => p.date === today);

  const totalToday    = todayPurchases.reduce((s, p) => s + (p.totalCost || 0), 0);
  const pendingTotal  = purchasesData.filter(p => p.status !== 'Pagado').reduce((s, p) => s + (p.totalCost || 0) - (p.partialAmount || 0), 0);
  const paidToday     = todayPurchases.filter(p => p.status === 'Pagado').reduce((s, p) => s + (p.totalCost || 0), 0);

  const setEl = (id, val) => { const e = document.getElementById(id); if (e) e.textContent = val; };
  setEl('purch-today-total',   formatCurrency(totalToday));
  setEl('purch-today-paid',    formatCurrency(paidToday));
  setEl('purch-pending-total', formatCurrency(pendingTotal));
  setEl('purch-today-count',   todayPurchases.length + ' compras');

  // Badge de deudas en sidebar
  const badge = document.getElementById('purchases-badge');
  const pendingCount = purchasesData.filter(p => p.status !== 'Pagado').length;
  if (badge) {
    badge.textContent = pendingCount;
    badge.style.display = pendingCount > 0 ? '' : 'none';
  }
}
