// =====================================================
// JIRETH J.C. — Módulo POS / Ventas
// =====================================================

let posProducts       = [];
let posCurrentOrder   = [];
let posActiveCat      = 'Todas';
let posSearchTerm     = '';
let posUnsubscribe    = null;

// ─── Inicializar POS ───────────────────────────────
function initPOS() {
  renderOrderPanel();
  subscribeProducts();
}

// ─── Suscripción en tiempo real a productos ────────
function subscribeProducts() {
  if (posUnsubscribe) posUnsubscribe();
  posUnsubscribe = db.collection('products')
    .where('active', '==', true)
    .orderBy('category')
    .onSnapshot(snapshot => {
      posProducts = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      buildCategoryBar();
      renderProductGrid();
    }, err => {
      showToast('Error al cargar productos: ' + err.message, 'error');
    });
}

// ─── Barra de categorías ───────────────────────────
function buildCategoryBar() {
  const bar = document.getElementById('pos-category-bar');
  if (!bar) return;
  const cats = ['Todas', ...new Set(posProducts.map(p => p.category))].sort((a, b) => a === 'Todas' ? -1 : a.localeCompare(b));
  bar.innerHTML = cats.map(c =>
    `<button class="filter-tab ${posActiveCat === c ? 'active' : ''}"
             onclick="setPosCategory('${c}')">${c}</button>`
  ).join('');
}

function setPosCategory(cat) {
  posActiveCat = cat;
  buildCategoryBar();
  renderProductGrid();
}

// ─── Buscador ──────────────────────────────────────
function posSearch(value) {
  posSearchTerm = value.toLowerCase();
  renderProductGrid();
}

// ─── Renderizar grid de productos ─────────────────
function renderProductGrid() {
  const grid = document.getElementById('pos-products-grid');
  if (!grid) return;

  const filtered = posProducts.filter(p => {
    const matchCat  = posActiveCat === 'Todas' || p.category === posActiveCat;
    const matchSearch = !posSearchTerm ||
      p.name.toLowerCase().includes(posSearchTerm) ||
      p.category.toLowerCase().includes(posSearchTerm);
    return matchCat && matchSearch;
  });

  if (filtered.length === 0) {
    grid.innerHTML = `<div class="pos-no-results">🔍 Sin resultados para "<strong>${sanitize(posSearchTerm || posActiveCat)}</strong>"</div>`;
    return;
  }

  filtered.sort((a, b) => a.name.localeCompare(b.name));
  grid.innerHTML = filtered.map(p => `
    <div class="product-card" onclick="posAddItem('${p.id}')" title="${sanitize(p.name)}">
      <span class="product-emoji">${categoryEmoji(p.category)}</span>
      <div class="product-cat-tag">${sanitize(p.category)}</div>
      <div class="product-name">${sanitize(p.name)}</div>
      <div class="product-price">${formatCurrency(p.price)}</div>
    </div>
  `).join('');
}

// ─── Agregar al pedido ─────────────────────────────
function posAddItem(productId) {
  const product = posProducts.find(p => p.id === productId);
  if (!product) return;

  const existing = posCurrentOrder.find(i => i.id === productId);
  if (existing) {
    existing.quantity++;
  } else {
    posCurrentOrder.push({
      id:       product.id,
      name:     product.name,
      category: product.category,
      price:    product.price,
      cost:     product.cost || 0,
      quantity: 1,
    });
  }
  renderOrderPanel();

  // Feedback visual (vibrar el card)
  const cards = document.querySelectorAll('.product-card');
  cards.forEach(c => {
    if (c.onclick.toString().includes(productId)) c.style.transform = 'scale(0.94)';
    setTimeout(() => { c.style.transform = ''; }, 150);
  });
}

// ─── Cambiar cantidad ──────────────────────────────
function posChangeQty(index, delta) {
  const item = posCurrentOrder[index];
  if (!item) return;
  item.quantity += delta;
  if (item.quantity <= 0) posCurrentOrder.splice(index, 1);
  renderOrderPanel();
}

function posSetQty(index, val) {
  const qty = parseInt(val);
  if (isNaN(qty) || qty <= 0) {
    posCurrentOrder.splice(index, 1);
  } else {
    posCurrentOrder[index].quantity = qty;
  }
  renderOrderPanel();
}

function posRemoveItem(index) {
  posCurrentOrder.splice(index, 1);
  renderOrderPanel();
}

function posClearOrder() {
  if (posCurrentOrder.length === 0) return;
  confirmAction('¿Limpiar el pedido actual?').then(confirmed => {
    if (!confirmed) return;
    posCurrentOrder = [];
    renderOrderPanel();
  });
}

// ─── Renderizar panel de pedido ────────────────────
function renderOrderPanel() {
  const listEl   = document.getElementById('order-items-list');
  const countEl  = document.getElementById('order-items-count');
  const totalEl  = document.getElementById('order-total-value');
  const subtotalEl = document.getElementById('order-subtotal-value');
  if (!listEl) return;

  const total = posCurrentOrder.reduce((s, i) => s + i.price * i.quantity, 0);
  const count = posCurrentOrder.reduce((s, i) => s + i.quantity, 0);

  if (countEl) countEl.textContent = count;
  if (totalEl) totalEl.textContent = formatCurrency(total);
  if (subtotalEl) subtotalEl.textContent = formatCurrency(total);

  if (posCurrentOrder.length === 0) {
    listEl.innerHTML = `
      <div class="order-empty">
        <div class="order-empty-icon">🛒</div>
        <div class="order-empty-text">Agrega productos del menú</div>
      </div>`;
    return;
  }

  listEl.innerHTML = posCurrentOrder.map((item, idx) => `
    <div class="order-item">
      <div class="order-item-info">
        <div class="order-item-name" title="${sanitize(item.name)}">${sanitize(item.name)}</div>
        <div class="order-item-unit">${formatCurrency(item.price)} × ud</div>
      </div>
      <div class="order-item-controls">
        <button class="qty-btn" onclick="posChangeQty(${idx}, -1)">−</button>
        <span class="qty-value">${item.quantity}</span>
        <button class="qty-btn" onclick="posChangeQty(${idx}, +1)">+</button>
      </div>
      <div class="order-item-subtotal">${formatCurrency(item.price * item.quantity)}</div>
      <button class="remove-item-btn" onclick="posRemoveItem(${idx})" title="Eliminar">🗑</button>
    </div>
  `).join('');
}

// ─── Registrar Venta ───────────────────────────────
async function posRegisterSale() {
  if (posCurrentOrder.length === 0) {
    showToast('Agrega al menos un producto al pedido.', 'warning');
    return;
  }

  const paymentMethod = document.getElementById('payment-method')?.value || 'Efectivo';
  const totalAmount   = posCurrentOrder.reduce((s, i) => s + i.price * i.quantity, 0);
  const totalCost     = posCurrentOrder.reduce((s, i) => s + (i.cost || 0) * i.quantity, 0);
  const profit        = totalAmount - totalCost;

  const saleData = {
    date:          firebase.firestore.FieldValue.serverTimestamp(),
    items:         posCurrentOrder.map(i => ({
      productId: i.id,
      name:      i.name,
      category:  i.category,
      price:     i.price,
      cost:      i.cost,
      quantity:  i.quantity,
      subtotal:  i.price * i.quantity,
    })),
    totalAmount,
    totalCost,
    profit,
    paymentMethod,
    cashierId:   currentUser.uid,
    cashierName: currentUserName,
  };

  try {
    const docRef = await db.collection('sales').add(saleData);
    showToast(`✅ Venta registrada: ${formatCurrency(totalAmount)}`, 'success');

    // Imprimir recibo (desactivado por ahora)
    // printReceipt(saleData, docRef.id);

    posCurrentOrder = [];
    renderOrderPanel();
  } catch (err) {
    console.error('Error al registrar venta:', err);
    showToast('Error al guardar la venta: ' + err.message, 'error');
  }
}

// ─── Imprimir Recibo ───────────────────────────────
function printReceipt(sale, saleId) {
  /*
  const now = new Date();
  const itemsHTML = (sale.items || []).map(i =>
    `<tr>
      <td>${sanitize(i.name)} x${i.quantity}</td>
      <td style="text-align:right">${formatCurrency(i.subtotal)}</td>
    </tr>`
  ).join('');

  const receiptEl = document.getElementById('print-receipt');
  if (!receiptEl) return;
  receiptEl.innerHTML = `
    <h3>JIRETH J.C.</h3>
    <p style="text-align:center;font-size:10px">Con la rica sazón de la abuela</p>
    <hr class="separator">
    <p>Fecha: ${now.toLocaleDateString('es-CO')}</p>
    <p>Hora:  ${now.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })}</p>
    <p>Cajero: ${sanitize(sale.cashierName)}</p>
    <p>Pago: ${sanitize(sale.paymentMethod)}</p>
    <hr class="separator">
    <table>${itemsHTML}</table>
    <hr class="separator">
    <table>
      <tr class="total-row"><td>TOTAL</td><td style="text-align:right">${formatCurrency(sale.totalAmount)}</td></tr>
    </table>
    <hr class="separator">
    <p style="text-align:center;font-size:10px">¡Gracias por su visita!</p>
    <p style="text-align:center;font-size:9px">Ref: ${saleId.slice(-6).toUpperCase()}</p>
  `;

  const printWin = window.open('', '_blank', 'width=320,height=500');
  if (printWin) {
    printWin.document.write(`
      <html><head><title>Recibo Jireth J.C.</title>
      <style>
        body { font-family: 'Courier New', monospace; font-size: 12px; margin: 10px; }
        hr   { border: none; border-top: 1px dashed #000; margin: 6px 0; }
        table { width: 100%; } td { padding: 2px 0; }
        .total-row { font-weight: bold; font-size: 14px; }
        h3 { text-align: center; margin-bottom: 2px; }
      </style></head><body>
      ${receiptEl.innerHTML}
      <script>window.onload = () => { window.print(); window.close(); }<\/script>
      </body></html>
    `);
    printWin.document.close();
  }
  */
}
