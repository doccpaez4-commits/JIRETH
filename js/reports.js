// =====================================================
// JIRETH J.C. — Módulo Reportes y KPIs (Solo Admin)
// =====================================================

let reportsCharts   = {};
let reportsPeriod   = 'today';
let reportsFromDate = '';
let reportsToDate   = '';
let reportsUnsubSales = null;
let reportsUnsubPurch = null;

// ─── Inicializar reportes ──────────────────────────
function initReports() {
  if (!isAdmin()) {
    showToast('Solo administradores pueden ver reportes.', 'error');
    navigateTo('pos-section');
    return;
  }
  const today = todayString();
  reportsFromDate = today;
  reportsToDate   = today;
  loadDailySummary();
  setReportsPeriod('today');
}

// ─── Cambiar período ───────────────────────────────
function setReportsPeriod(period) {
  reportsPeriod = period;
  const today = new Date();
  const todayStr = today.toISOString().split('T')[0];

  switch (period) {
    case 'today':
      reportsFromDate = todayStr;
      reportsToDate   = todayStr;
      break;
    case 'week': {
      const start = new Date(today);
      start.setDate(today.getDate() - today.getDay() + (today.getDay() === 0 ? -6 : 1));
      reportsFromDate = start.toISOString().split('T')[0];
      reportsToDate   = todayStr;
      break;
    }
    case 'month':
      reportsFromDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-01`;
      reportsToDate   = todayStr;
      break;
    case 'year':
      reportsFromDate = `${today.getFullYear()}-01-01`;
      reportsToDate   = todayStr;
      break;
    case 'custom':
      reportsFromDate = document.getElementById('reports-from-date')?.value || todayStr;
      reportsToDate   = document.getElementById('reports-to-date')?.value   || todayStr;
      break;
  }

  // Actualizar botones
  document.querySelectorAll('.period-btn').forEach(b =>
    b.classList.toggle('active', b.dataset.period === period)
  );

  loadReportsData();
}

// ─── Resumen del Día (widget always visible) ───────────
async function loadDailySummary() {
  if (!isAdmin()) return;
  const today = todayString();

  // Actualizar feccha mostrada
  const dateEl = document.getElementById('daily-summary-date');
  if (dateEl) {
    const d = new Date();
    dateEl.textContent = d.toLocaleDateString('es-CO', { weekday:'long', day:'2-digit', month:'long', year:'numeric' });
  }

  try {
    const [salesSnap, purchSnap] = await Promise.all([
      db.collection('sales')
        .where('date', '>=', firebase.firestore.Timestamp.fromDate(new Date(today + 'T00:00:00')))
        .where('date', '<=', firebase.firestore.Timestamp.fromDate(new Date(today + 'T23:59:59')))
        .get(),
      db.collection('purchases').where('date', '>=', today).where('date', '<=', today).get(),
    ]);

    const allPurchSnap   = await db.collection('purchases').get();

    const dailySales     = salesSnap.docs.map(d => ({ ...d.data() }));
    const todayPurchases = purchSnap.docs.map(d => ({ ...d.data() }));
    const allPurchases   = allPurchSnap.docs.map(d => ({ ...d.data() }));

    const salesTotal    = dailySales.reduce((s, v) => s + (v.totalAmount || 0), 0);
    const salesCost     = dailySales.reduce((s, v) => s + (v.totalCost   || 0), 0);
    const profit        = salesTotal - salesCost;
    const margin        = salesTotal > 0 ? (profit / salesTotal * 100) : 0;
    const purchTotal    = todayPurchases.reduce((s, p) => s + (p.totalCost || 0), 0);
    const pendingDebt   = allPurchases
      .filter(p => p.status !== 'Pagado')
      .reduce((s, p) => s + (p.totalCost || 0) - (p.partialAmount || 0), 0);

    const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    set('daily-sales-total',     formatCurrency(salesTotal));
    set('daily-sales-count',     dailySales.length + ' ' + (dailySales.length === 1 ? 'venta' : 'ventas'));
    set('daily-purchases-total', formatCurrency(purchTotal));
    set('daily-purchases-count', todayPurchases.length + ' compras');
    set('daily-pending-debt',    formatCurrency(pendingDebt));
    set('daily-profit',          formatCurrency(profit));
    set('daily-margin',          formatPercent(margin) + ' margen');

    const profitEl = document.getElementById('daily-profit');
    if (profitEl) profitEl.style.color = profit >= 0 ? 'var(--success)' : 'var(--danger)';

  } catch (err) {
    console.error('Error cargando resumen del día:', err);
  }
}

// ─── Cargar datos del período ──────────────────────────
async function loadReportsData() {
  if (!isAdmin()) return;
  showLoading();
  try {
    const [salesSnap, purchSnap] = await Promise.all([
      db.collection('sales')
        .where('date', '>=', firebase.firestore.Timestamp.fromDate(new Date(reportsFromDate + 'T00:00:00')))
        .where('date', '<=', firebase.firestore.Timestamp.fromDate(new Date(reportsToDate   + 'T23:59:59')))
        .orderBy('date', 'desc')
        .get(),
      db.collection('purchases')
        .where('date', '>=', reportsFromDate)
        .where('date', '<=', reportsToDate)
        .get(),
    ]);

    const sales     = salesSnap.docs.map(d => ({ id: d.id, ...d.data() }));
    const purchases = purchSnap.docs.map(d => ({ id: d.id, ...d.data() }));

    renderKPIs(sales, purchases);
    renderMonthlyChart(sales, purchases);
    renderCategoryChart(sales);
    renderTopProducts(sales);
    renderSalesTable(sales);
    renderPurchasesSummary(purchases);
    renderSupplierCards(purchases);
  } catch (err) {
    console.error('Error al cargar reportes:', err);
    showToast('Error al cargar reportes: ' + err.message, 'error');
  } finally {
    hideLoading();
  }
}

// ─── KPIs del período ──────────────────────────────
function renderKPIs(sales, purchases) {
  const revenue    = sales.reduce((s, v) => s + (v.totalAmount || 0), 0);
  const costSales  = sales.reduce((s, v) => s + (v.totalCost   || 0), 0);
  const profit     = revenue - costSales;
  const margin     = revenue > 0 ? (profit / revenue * 100) : 0;
  const totalPurch = purchases.reduce((s, p) => s + (p.totalCost || 0), 0);
  const pendingDebt = purchases
    .filter(p => p.status !== 'Pagado')
    .reduce((s, p) => s + (p.totalCost || 0) - (p.partialAmount || 0), 0);

  const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
  set('kpi-revenue',     formatCurrency(revenue));
  set('kpi-costs',       formatCurrency(totalPurch));
  set('kpi-profit',      formatCurrency(profit));
  set('kpi-margin',      formatPercent(margin));
  set('kpi-sales-count', sales.length + ' ventas');
  set('kpi-pending',     formatCurrency(pendingDebt));

  const profitEl = document.getElementById('kpi-profit');
  if (profitEl) profitEl.style.color = profit >= 0 ? 'var(--success)' : 'var(--danger)';

  const debtAlert = document.getElementById('debt-alert');
  if (debtAlert) {
    debtAlert.style.display = pendingDebt > 0 ? 'flex' : 'none';
    const debtEl = document.getElementById('debt-alert-amount');
    if (debtEl) debtEl.textContent = formatCurrency(pendingDebt);
  }
}

// ─── Gráfico: Ventas vs Costos por día ────────────
function renderMonthlyChart(sales, purchases) {
  const ctx = document.getElementById('chart-monthly')?.getContext('2d');
  if (!ctx) return;

  // Agrupar por fecha
  const salesByDate = {};
  const purchByDate = {};
  sales.forEach(s => {
    const d = s.date?.toDate ? s.date.toDate().toISOString().split('T')[0] : s.date;
    if (d) salesByDate[d] = (salesByDate[d] || 0) + (s.totalAmount || 0);
  });
  purchases.forEach(p => {
    if (p.date) purchByDate[p.date] = (purchByDate[p.date] || 0) + (p.totalCost || 0);
  });

  const allDates = [...new Set([...Object.keys(salesByDate), ...Object.keys(purchByDate)])].sort();
  const labels   = allDates.map(d => new Date(d + 'T00:00:00').toLocaleDateString('es-CO', { day: '2-digit', month: 'short' }));

  if (reportsCharts['monthly']) reportsCharts['monthly'].destroy();
  reportsCharts['monthly'] = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        {
          label: 'Ventas',
          data: allDates.map(d => salesByDate[d] || 0),
          backgroundColor: 'rgba(5,150,105,0.18)',
          borderColor: '#059669',
          borderWidth: 2,
          borderRadius: 6,
        },
        {
          label: 'Compras/Costos',
          data: allDates.map(d => purchByDate[d] || 0),
          backgroundColor: 'rgba(220,38,38,0.12)',
          borderColor: '#DC2626',
          borderWidth: 2,
          borderRadius: 6,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { labels: { color: '#374151', font: { size: 11, family: 'Inter' } } },
        tooltip: {
          callbacks: {
            label: ctx => `${ctx.dataset.label}: ${formatCurrency(ctx.raw)}`,
          },
        },
      },
      scales: {
        x: { ticks: { color: '#6B7280', font: { size: 10 } }, grid: { color: 'rgba(0,0,0,0.04)' } },
        y: {
          ticks: {
            color: '#6B7280', font: { size: 10 },
            callback: v => '$' + (v / 1000).toFixed(0) + 'k',
          },
          grid: { color: 'rgba(0,0,0,0.04)' },
        },
      },
    },
  });
}

// ─── Gráfico: Donut por Categoría ─────────────────
function renderCategoryChart(sales) {
  const ctx = document.getElementById('chart-category')?.getContext('2d');
  if (!ctx) return;

  const catTotals = {};
  sales.forEach(s => {
    (s.items || []).forEach(i => {
      catTotals[i.category] = (catTotals[i.category] || 0) + (i.subtotal || 0);
    });
  });

  const colors = ['#F4A500','#C0392B','#27AE60','#3498DB','#9B59B6','#E67E22','#1ABC9C'];
  const labels = Object.keys(catTotals);
  const data   = labels.map(l => catTotals[l]);

  if (reportsCharts['category']) reportsCharts['category'].destroy();
  if (labels.length === 0) return;

  reportsCharts['category'] = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels,
      datasets: [{ data, backgroundColor: colors, borderWidth: 2, borderColor: '#ffffff' }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'bottom',
          labels: { color: '#374151', font: { size: 10, family: 'Inter' }, padding: 10, boxWidth: 12 },
        },
        tooltip: {
          callbacks: { label: ctx => `${ctx.label}: ${formatCurrency(ctx.raw)}` },
        },
      },
      cutout: '65%',
    },
  });
}

// ─── Top Productos Vendidos ────────────────────────
function renderTopProducts(sales) {
  const el = document.getElementById('top-products-list');
  if (!el) return;

  const productMap = {};
  sales.forEach(s => {
    (s.items || []).forEach(i => {
      if (!productMap[i.name]) productMap[i.name] = { name: i.name, category: i.category, qty: 0, revenue: 0 };
      productMap[i.name].qty     += i.quantity;
      productMap[i.name].revenue  += i.subtotal || 0;
    });
  });

  const sorted = Object.values(productMap).sort((a, b) => b.revenue - a.revenue).slice(0, 8);

  if (sorted.length === 0) {
    el.innerHTML = `<li class="empty-state" style="padding:20px"><div class="empty-state-icon">📊</div><p>Sin ventas en el período</p></li>`;
    return;
  }

  el.innerHTML = sorted.map((p, i) => {
    const rankClass = i === 0 ? 'rank-1' : i === 1 ? 'rank-2' : i === 2 ? 'rank-3' : 'rank-other';
    return `
    <li class="top-product-item">
      <div class="top-product-rank ${rankClass}">${i + 1}</div>
      <div class="top-product-info">
        <div class="top-product-name">${sanitize(p.name)}</div>
        <div class="top-product-category">${categoryEmoji(p.category)} ${sanitize(p.category)}</div>
      </div>
      <div class="top-product-value">
        <span class="top-product-amount">${formatCurrency(p.revenue)}</span>
        <span class="top-product-qty">${p.qty} unid.</span>
      </div>
    </li>`;
  }).join('');
}

// ─── Tabla de Ventas ───────────────────────────────
function renderSalesTable(sales) {
  const tbody = document.getElementById('reports-sales-tbody');
  if (!tbody) return;

  if (sales.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7"><div class="empty-state"><div class="empty-state-icon">🧾</div><div class="empty-state-title">Sin ventas en el período</div></div></td></tr>`;
    return;
  }

  tbody.innerHTML = sales.map(s => {
    let dateStr = '—', timeStr = '—';
    if (s.date && typeof s.date.toDate === 'function') {
      dateStr = formatDate(s.date);
      timeStr = formatTime(s.date);
    } else if (s.date && s.date.seconds) {
      const d = new Date(s.date.seconds * 1000);
      dateStr = d.toLocaleDateString('es-CO');
      timeStr = d.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' });
    } else if (typeof s.date === 'string') {
      const d = new Date(s.date);
      if (!isNaN(d)) {
        dateStr = d.toLocaleDateString('es-CO');
        timeStr = d.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' });
      }
    }
    const items = (s.items || []).map(i => sanitize(i.name)).join(', ');
    return `
    <tr>
      <td>${dateStr} <span style="color:var(--text-muted);font-size:0.75rem">${timeStr}</span></td>
      <td style="max-width:220px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${items}</td>
      <td>${sanitize(s.cashierName || '—')}</td>
      <td><span class="badge badge-info">${sanitize(s.paymentMethod || 'Efectivo')}</span></td>
      <td style="color:var(--gold);font-weight:700">${formatCurrency(s.totalAmount)}</td>
      <td style="color:${(s.profit || 0) >= 0 ? 'var(--success)' : 'var(--danger)'};font-weight:600">
        ${formatCurrency(s.profit || 0)}
      </td>
      <td>
        ${isAdmin() ? `<button class="btn btn-ghost btn-sm" style="color:var(--danger)" onclick="deleteSale('${s.id}')">🗑</button>` : ''}
      </td>
    </tr>`;
  }).join('');
}

// ─── Eliminar Venta ────────────────────────────────
async function deleteSale(saleId) {
  if (!isAdmin()) { showToast('Acción exclusiva para administradores.', 'error'); return; }
  if (!(await confirmAction('¿Eliminar esta venta? Esto recalculará los reportes.'))) return;
  
  try {
    showLoading();
    await db.collection('sales').doc(saleId).delete();
    showToast('Venta eliminada correctamente.', 'success');
    loadReportsData(); // Recargar la tabla y KPIs
  } catch (err) {
    console.error('Error al eliminar venta:', err);
    showToast('Error al eliminar venta: ' + err.message, 'error');
  } finally {
    hideLoading();
  }
}

// ─── Resumen de Compras del período ───────────────
function renderPurchasesSummary(purchases) {
  const el = document.getElementById('reports-purchases-summary');
  if (!el) return;
  const total   = purchases.reduce((s, p) => s + (p.totalCost || 0), 0);
  const pending = purchases.filter(p => p.status !== 'Pagado').reduce((s, p) => s + (p.totalCost || 0) - (p.partialAmount || 0), 0);
  el.innerHTML = `
    <div style="display:flex;gap:20px;flex-wrap:wrap;margin-bottom:16px">
      <div class="kpi-card kpi-costs" style="flex:1;min-width:150px">
        <div class="kpi-icon">🛒</div>
        <div class="kpi-label">Total Compras</div>
        <div class="kpi-value">${formatCurrency(total)}</div>
        <div class="kpi-sub">${purchases.length} registros</div>
      </div>
      <div class="kpi-card kpi-pending" style="flex:1;min-width:150px">
        <div class="kpi-icon">⏳</div>
        <div class="kpi-label">Deudas Pendientes</div>
        <div class="kpi-value">${formatCurrency(pending)}</div>
        <div class="kpi-sub">${purchases.filter(p => p.status !== 'Pagado').length} pendientes</div>
      </div>
    </div>`;
}

// ─── Cards de Proveedores ──────────────────────────
function renderSupplierCards(purchases) {
  const el = document.getElementById('suppliers-grid');
  if (!el) return;

  const supplierMap = {};
  purchases.forEach(p => {
    const s = p.supplier || 'Sin especificar';
    if (!supplierMap[s]) supplierMap[s] = { total: 0, debt: 0, count: 0 };
    supplierMap[s].total += p.totalCost || 0;
    supplierMap[s].count++;
    if (p.status !== 'Pagado') {
      supplierMap[s].debt += (p.totalCost || 0) - (p.partialAmount || 0);
    }
  });

  const suppliers = Object.entries(supplierMap).sort((a, b) => b[1].total - a[1].total);
  if (suppliers.length === 0) {
    el.innerHTML = `<div class="empty-state"><div class="empty-state-icon">🏪</div><p>Sin compras en el período</p></div>`;
    return;
  }

  el.innerHTML = suppliers.map(([name, data]) => `
    <div class="supplier-card ${data.debt > 0 ? 'has-debt' : 'no-debt'}">
      <div class="supplier-name">🏪 ${sanitize(name)}</div>
      <div class="supplier-total">Total compras: ${formatCurrency(data.total)} (${data.count} reg.)</div>
      <div class="supplier-debt ${data.debt > 0 ? 'danger' : 'safe'}">
        ${data.debt > 0 ? `⏳ Deuda: ${formatCurrency(data.debt)}` : '✅ Sin deudas'}
      </div>
    </div>
  `).join('');
}

// ─── Exportar Reporte CSV ──────────────────────────
async function exportReportCSV() {
  if (!isAdmin()) { showToast('Solo administradores pueden exportar.', 'error'); return; }
  try {
    const [salesSnap, purchSnap] = await Promise.all([
      db.collection('sales')
        .where('date', '>=', firebase.firestore.Timestamp.fromDate(new Date(reportsFromDate + 'T00:00:00')))
        .where('date', '<=', firebase.firestore.Timestamp.fromDate(new Date(reportsToDate + 'T23:59:59')))
        .orderBy('date', 'desc').get(),
      db.collection('purchases')
        .where('date', '>=', reportsFromDate)
        .where('date', '<=', reportsToDate).get(),
    ]);

    const sales     = salesSnap.docs.map(d => ({ id: d.id, ...d.data() }));
    const purchases = purchSnap.docs.map(d => ({ id: d.id, ...d.data() }));

    const revenue   = sales.reduce((s, v) => s + (v.totalAmount || 0), 0);
    const costSales = sales.reduce((s, v) => s + (v.totalCost   || 0), 0);
    const profit    = revenue - costSales;
    const totalPurch = purchases.reduce((s, p) => s + (p.totalCost || 0), 0);

    let csv = `REPORTE JIRETH J.C.\n`;
    csv += `Período: ${reportsFromDate} al ${reportsToDate}\n\n`;
    csv += `== RESUMEN ==\n`;
    csv += `Ingresos Brutos,$${revenue}\n`;
    csv += `Costo de Ventas,$${costSales}\n`;
    csv += `Ganancia Neta,$${profit}\n`;
    csv += `Total Compras,$${totalPurch}\n`;
    csv += `Margen,%${revenue > 0 ? (profit / revenue * 100).toFixed(1) : 0}\n\n`;
    csv += `== VENTAS ==\nFecha,Hora,Cajero,Método,Total,Ganancia\n`;
    sales.forEach(s => {
      const d = s.date?.toDate ? s.date.toDate() : new Date();
      csv += `"${d.toLocaleDateString('es-CO')}","${d.toLocaleTimeString('es-CO',{hour:'2-digit',minute:'2-digit'})}","${s.cashierName}","${s.paymentMethod || 'Efectivo'}",${s.totalAmount},${s.profit || 0}\n`;
    });
    csv += `\n== COMPRAS ==\nFecha,Producto,Categoría,Proveedor,Cantidad,Costo Total,Estado\n`;
    purchases.forEach(p => {
      csv += `"${p.date}","${p.item}","${p.category}","${p.supplier}","${p.quantity} ${p.unit}",${p.totalCost},"${p.status}"\n`;
    });

    exportCSV(csv, `Reporte_JirethJC_${reportsFromDate}_${reportsToDate}.csv`);
    showToast('Reporte CSV exportado correctamente.', 'success');
  } catch (err) {
    showToast('Error al exportar: ' + err.message, 'error');
  }
}
