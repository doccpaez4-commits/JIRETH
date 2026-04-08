// =====================================================
// JIRETH J.C. — Módulo Inventario / Productos
// =====================================================

let invProducts    = [];
let invEditingId   = null;
let invUnsubscribe = null;

const CATEGORIES = ['Sopas', 'Secos', 'Desayunos', 'Bebidas', 'Tintos', 'Gaseosas', 'Otros'];

const DEFAULT_PRODUCTS = [
  // Desayunos
  { name: "Caldo de costilla + huevos + chocolate", category: "Desayunos", price: 13000, cost: 6000, active: true },
  { name: "Caldo de plátano + huevos + chocolate", category: "Desayunos", price: 13000, cost: 5000, active: true },
  { name: "Caldo de pescado + huevos + chocolate", category: "Desayunos", price: 16000, cost: 8000, active: true },
  { name: "Caldo de gallina + huevos + chocolate", category: "Desayunos", price: 16000, cost: 8000, active: true },
  { name: "Tamal con chocolate y pan", category: "Desayunos", price: 13000, cost: 6000, active: true },
  { name: "Moñona + jugo del día", category: "Desayunos", price: 16000, cost: 7000, active: true },
  { name: "Mute con pata + chocolate y huevos", category: "Desayunos", price: 16000, cost: 8000, active: true },
  { name: "Sopa de pajarilla + huevos + chocolate", category: "Desayunos", price: 16000, cost: 8000, active: true },
  { name: "Sopa de criadillas + choco + huevos", category: "Desayunos", price: 16000, cost: 8000, active: true },
  { name: "Caldo con gallina", category: "Desayunos", price: 13000, cost: 6500, active: true },
  { name: "Costilla o plátano", category: "Desayunos", price: 7000, cost: 3500, active: true },
  { name: "Pescado, raíz, pajarilla o mute con pata", category: "Desayunos", price: 10000, cost: 5000, active: true },
  { name: "Tamal", category: "Desayunos", price: 8000, cost: 4000, active: true },
  { name: "Huevos fritos con arroz", category: "Desayunos", price: 5000, cost: 2500, active: true },
  { name: "Huevos rancheros con arroz", category: "Desayunos", price: 7000, cost: 3500, active: true },
  { name: "Huevos con mazorca y arroz", category: "Desayunos", price: 8000, cost: 4000, active: true },

  // Almuerzos
  { name: "Carne o higado + sopa", category: "Almuerzos", price: 13000, cost: 6500, active: true },
  { name: "Pollo, pechuga o lomo + sopa", category: "Almuerzos", price: 15000, cost: 7500, active: true },
  { name: "Sobrebarriga + sopa", category: "Almuerzos", price: 15000, cost: 7500, active: true },
  { name: "Gallina + sopa", category: "Almuerzos", price: 16000, cost: 8000, active: true },
  { name: "Bagre + sopa", category: "Almuerzos", price: 16000, cost: 8000, active: true },
  { name: "Mojarra + sopa", category: "Almuerzos", price: 16000, cost: 8000, active: true },
  { name: "Pata o geta sudada", category: "Almuerzos", price: 15000, cost: 7500, active: true },
  { name: "Pechuga especial", category: "Almuerzos", price: 20000, cost: 10000, active: true },
  { name: "Mojarra especial", category: "Almuerzos", price: 24000, cost: 12000, active: true },

  // Jugos
  { name: "Jugo de naranja", category: "Jugos", price: 3500, cost: 1500, active: true },
  { name: "Jugo de guanábana con leche", category: "Jugos", price: 5000, cost: 2500, active: true },
  { name: "Jugo de fresa con leche", category: "Jugos", price: 5000, cost: 2500, active: true },

  // Bebidas y Combos
  { name: "Gaseosa 350", category: "Gaseosas", price: 3000, cost: 1500, active: true },
  { name: "Gaseosa No Retornable", category: "Gaseosas", price: 3000, cost: 1500, active: true },
  { name: "Gaseosa 1.5L Coca-Cola", category: "Gaseosas", price: 7000, cost: 4000, active: true },
  { name: "Gaseosa 2.25L Coca-Cola", category: "Gaseosas", price: 10000, cost: 6000, active: true },
  { name: "Gaseosa 1.5L Postobón", category: "Gaseosas", price: 5500, cost: 3500, active: true },
  { name: "Jugos Hit", category: "Bebidas", price: 3000, cost: 1500, active: true },
  { name: "Hit en caja", category: "Bebidas", price: 2000, cost: 1000, active: true },
  { name: "Jugo del Valle", category: "Bebidas", price: 3000, cost: 1500, active: true },
  { name: "Gatorade", category: "Bebidas", price: 4000, cost: 2500, active: true },
  { name: "Refajo", category: "Bebidas", price: 7000, cost: 4000, active: true },
  { name: "Agua", category: "Bebidas", price: 2000, cost: 1000, active: true },
  { name: "Agua (pequeña)", category: "Bebidas", price: 1000, cost: 500, active: true },
  { name: "Natu Malta", category: "Bebidas", price: 3000, cost: 1500, active: true },
  { name: "Cerveza Aguila", category: "Bebidas", price: 3500, cost: 2000, active: true }
];

// ─── Inicializar Inventario ────────────────────────
async function initInventory() {
  populateCategorySelects();
  subscribeInventory();
  await seedDefaultProductsIfEmpty();
}

// ─── Seedear productos por defecto ─────────────────
async function seedDefaultProductsIfEmpty() {
  try {
    const snap = await db.collection('products').limit(1).get();
    if (!snap.empty) return; // Ya hay productos
    const batch = db.batch();
    DEFAULT_PRODUCTS.forEach(p => {
      const ref = db.collection('products').doc();
      batch.set(ref, {
        ...p,
        createdAt: firebase.firestore.FieldValue.serverTimestamp(),
        updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
      });
    });
    await batch.commit();
    showToast('Menú inicial cargado correctamente.', 'success');
  } catch (err) {
    console.error('Error al seedear productos:', err);
  }
}

// ─── Suscripción Firestore ─────────────────────────
function subscribeInventory() {
  if (invUnsubscribe) invUnsubscribe();
  invUnsubscribe = db.collection('products')
    .orderBy('category')
    .onSnapshot(snapshot => {
      invProducts = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      renderInventoryTable();
    }, err => {
      showToast('Error al cargar inventario: ' + err.message, 'error');
    });
}

// ─── Poblar selects de categoría ──────────────────
function populateCategorySelects() {
  const selects = document.querySelectorAll('.category-select');
  selects.forEach(sel => {
    sel.innerHTML = CATEGORIES.map(c => `<option value="${c}">${c}</option>`).join('');
  });
}

// ─── Renderizar tabla de inventario ───────────────
function renderInventoryTable() {
  const tbody = document.getElementById('inventory-tbody');
  const countEl = document.getElementById('inv-product-count');
  if (countEl) countEl.textContent = invProducts.length + ' productos';
  if (!tbody) return;

  const sorted = [...invProducts].sort((a, b) => {
    if (a.category !== b.category) return a.category.localeCompare(b.category);
    return a.name.localeCompare(b.name);
  });

  if (sorted.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6"><div class="empty-state"><div class="empty-state-icon">📦</div><div class="empty-state-title">Sin productos</div></div></td></tr>`;
    return;
  }

  tbody.innerHTML = sorted.map(p => `
    <tr class="${p.active ? '' : 'inactive-row'}" style="${p.active ? '' : 'opacity:0.5'}">
      <td><strong style="color:var(--text-primary)">${sanitize(p.name)}</strong></td>
      <td>${categoryEmoji(p.category)} ${sanitize(p.category)}</td>
      <td style="color:var(--gold);font-weight:700">${formatCurrency(p.price)}</td>
      <td style="color:var(--text-muted)">${formatCurrency(p.cost || 0)}</td>
      <td>
        ${p.active
          ? '<span class="badge badge-success">Activo</span>'
          : '<span class="badge badge-danger">Inactivo</span>'}
      </td>
      <td>
        <div class="btn-group">
          ${isAdmin() ? `
            <button class="btn btn-ghost btn-sm" onclick="invEditProduct('${p.id}')">✏️ Editar</button>
            <button class="btn btn-${p.active ? 'outline' : 'success'} btn-sm"
              onclick="invToggleActive('${p.id}', ${!p.active})">
              ${p.active ? '🔇 Desactivar' : '✅ Activar'}
            </button>
          ` : ''}
        </div>
      </td>
    </tr>
  `).join('');
}

// ─── Editar producto ───────────────────────────────
function invEditProduct(productId) {
  if (!requireAdmin()) return;
  const product = invProducts.find(p => p.id === productId);
  if (!product) return;

  invEditingId = productId;
  document.getElementById('inv-product-name').value     = product.name;
  document.getElementById('inv-product-category').value = product.category;
  document.getElementById('inv-product-price').value    = product.price;
  document.getElementById('inv-product-cost').value     = product.cost || 0;
  document.getElementById('inv-modal-title').textContent = '✏️ Editar Producto';
  openModal('inv-modal');
}

// ─── Nuevo producto ────────────────────────────────
function invNewProduct() {
  if (!requireAdmin()) return;
  invEditingId = null;
  document.getElementById('inv-product-name').value     = '';
  document.getElementById('inv-product-category').value = 'Sopas';
  document.getElementById('inv-product-price').value    = '';
  document.getElementById('inv-product-cost').value     = '';
  document.getElementById('inv-modal-title').textContent = '➕ Nuevo Producto';
  openModal('inv-modal');
}

// ─── Guardar producto ──────────────────────────────
async function invSaveProduct() {
  if (!requireAdmin()) return;

  const name     = document.getElementById('inv-product-name').value.trim();
  const category = document.getElementById('inv-product-category').value;
  const price    = parseFloat(document.getElementById('inv-product-price').value);
  const cost     = parseFloat(document.getElementById('inv-product-cost').value) || 0;

  if (!name || !category || isNaN(price) || price < 0) {
    showToast('Completa nombre, categoría y precio correctamente.', 'warning');
    return;
  }

  const data = {
    name, category, price, cost,
    updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
  };

  try {
    if (invEditingId) {
      await db.collection('products').doc(invEditingId).update(data);
      showToast('Producto actualizado correctamente.', 'success');
    } else {
      await db.collection('products').add({
        ...data,
        active: true,
        createdAt: firebase.firestore.FieldValue.serverTimestamp(),
      });
      showToast('Producto creado correctamente.', 'success');
    }
    closeModal('inv-modal');
    invEditingId = null;
  } catch (err) {
    console.error('Error al guardar producto:', err);
    showToast('Error al guardar: ' + err.message, 'error');
  }
}

// ─── Activar/Desactivar Producto ───────────────────
async function invToggleActive(id, currentStatus) {
  if (!(await confirmAction(`¿Seguro que deseas ${currentStatus ? 'desactivar' : 'activar'} este producto?`))) return;
  try {
    await db.collection('products').doc(id).update({ active: !currentStatus, updatedAt: firebase.firestore.FieldValue.serverTimestamp() });
    showToast(`Producto ${!currentStatus ? 'activado' : 'desactivado'}.`, !currentStatus ? 'success' : 'warning');
  } catch (err) {
    showToast('Error: ' + err.message, 'error');
  }
}
