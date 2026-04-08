// =====================================================
// JIRETH J.C. — Modo Demo (sin Firebase real)
// Se activa automáticamente cuando firebase-config.js
// tiene valores placeholder (REEMPLAZAR_...)
// =====================================================

if (window.DEMO_MODE) {
  console.log('%c🎯 MODO DEMO ACTIVO — Jireth J.C.', 'background:#DC2626;color:white;font-weight:bold;padding:4px 8px;border-radius:4px');
  console.log('Credenciales:\n  Admin  → admin@demo.com  / Jireth2024\n  Cajero → cajero@demo.com / Jireth2024');

  // ── Generar ID aleatorio ────────────────────────────
  function _genId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2, 6);
  }

  // ── Credenciales demo ───────────────────────────────
  const DEMO_PASS = 'Jireth2024';
  const DEMO_USERS = {
    'admin@demo.com':  { uid: 'uid-admin-001',  role: 'admin',   name: 'Admin Demo',  email: 'admin@demo.com'  },
    'cajero@demo.com': { uid: 'uid-cajero-001', role: 'cashier', name: 'Cajero Demo', email: 'cajero@demo.com' },
  };

  // ── Estado de sesión ────────────────────────────────
  let _currentUser = null;
  try {
    const saved = localStorage.getItem('jdemo_user');
    if (saved) _currentUser = JSON.parse(saved);
  } catch(e) {}

  // ── Store en memoria + localStorage ─────────────────
  const _store = {
    products:  [],
    sales:     [],
    purchases: [],
    users: [
      { id: 'uid-admin-001',  email: 'admin@demo.com',  name: 'Admin Demo',  role: 'admin'   },
      { id: 'uid-cajero-001', email: 'cajero@demo.com', name: 'Cajero Demo', role: 'cashier' },
    ],
  };

  // Restaurar datos persistidos
  ['products', 'sales', 'purchases'].forEach(col => {
    try {
      const saved = localStorage.getItem('jdemo_' + col);
      if (saved) _store[col] = JSON.parse(saved);
    } catch(e) {}
  });

  // ── Limpiar datos corruptos (IDs undefined de versión anterior) ──
  let needsMigration = false;
  ['products', 'sales', 'purchases'].forEach(col => {
    const before = (_store[col] || []).length;
    _store[col] = (_store[col] || []).filter(d => d && d.id && d.id !== 'undefined');
    if (_store[col].length !== before) needsMigration = true;
  });
  if (needsMigration) {
    console.log('🔧 Demo: datos corruptos detectados y limpiados. Re-seeding productos...');
    ['products', 'sales', 'purchases'].forEach(col => {
      try { localStorage.removeItem('jdemo_' + col); } catch(e) {}
    });
    _store.products  = [];
    _store.sales     = [];
    _store.purchases = [];
  }

  function _saveData(col) {
    try { localStorage.setItem('jdemo_' + col, JSON.stringify(_store[col] || [])); } catch(e) {}
  }

  // ── Listeners reactivos ──────────────────────────────
  const _listeners = {};
  function _notify(col) {
    (_listeners[col] || []).forEach(fn => {
      try { fn(_store[col]); } catch(e) {}
    });
  }

  // ── Limpiar timestamp falso ─────────────────────────
  function _makeTs() {
    const d = new Date();
    return { toDate: () => d, seconds: d.getTime() / 1000 };
  }
  function _clean(data) {
    const out = {};
    for (const k in data) {
      const v = data[k];
      out[k] = (v && typeof v === 'object' && v._isTS) ? _makeTs() : v;
    }
    return out;
  }

  // ═══ Clase MockCollection ════════════════════════════
  class MockCol {
    constructor(name, conditions = [], order = null, orderDir = 'asc', lim = null) {
      this.name = name;
      this.conditions = conditions;
      this.order = order;
      this.orderDir = orderDir;
      this.lim = lim;
    }

    where(f, op, v) {
      return new MockCol(this.name, [...this.conditions, {f, op, v}], this.order, this.orderDir, this.lim);
    }
    orderBy(f, dir = 'asc') {
      return new MockCol(this.name, this.conditions, f, dir, this.lim);
    }
    limit(n) {
      return new MockCol(this.name, this.conditions, this.order, this.orderDir, n);
    }

    _filter() {
      let data = (_store[this.name] || []).slice();
      for (const c of this.conditions) {
        data = data.filter(d => {
          const val  = d[c.f];
          const cVal = (c.v && c.v.seconds != null) ? c.v.seconds : c.v;
          const dVal = (val && val.seconds != null)  ? val.seconds  : val;
          if (c.op === '==') return dVal === cVal;
          if (c.op === '>=') return dVal >= cVal;
          if (c.op === '<=') return dVal <= cVal;
          return true;
        });
      }
      if (this.order) {
        const ord = this.order;
        const dir = this.orderDir;
        data.sort((a, b) => {
          const av = a[ord], bv = b[ord];
          const as = av && av.seconds != null ? av.seconds : av;
          const bs = bv && bv.seconds != null ? bv.seconds : bv;
          const cmp = as < bs ? -1 : as > bs ? 1 : 0;
          return dir === 'desc' ? -cmp : cmp;
        });
      }
      if (this.lim) data = data.slice(0, this.lim);
      return data;
    }

    async get() {
      const data = this._filter();
      return {
        empty: data.length === 0,
        size:  data.length,
        docs:  data.map(d => ({ id: d.id, exists: true, data: () => ({...d}) })),
      };
    }

    onSnapshot(cb) {
      const colName = this.name;
      const self = this;
      const fn = () => {
        const data = self._filter();
        cb({ docs: data.map(d => ({ id: d.id, data: () => ({...d}) })) });
      };
      if (!_listeners[colName]) _listeners[colName] = [];
      _listeners[colName].push(fn);
      fn(); // Disparo inmediato
      return () => {
        _listeners[colName] = (_listeners[colName] || []).filter(l => l !== fn);
      };
    }

    async add(data) {
      const id = _genId();
      const cleaned = _clean(data);
      const doc = { ...cleaned, id };
      if (!_store[this.name]) _store[this.name] = [];
      _store[this.name].push(doc);
      _saveData(this.name);
      _notify(this.name);
      return { id };
    }

    doc(id) {
      // Si no se pasa ID, generamos uno nuevo (para batch operations)
      return new MockDoc(this.name, id || _genId());
    }
  }

  // ═══ Clase MockDoc ════════════════════════════════════
  class MockDoc {
    constructor(colName, id) {
      this.colName = colName;
      this.id = id || _genId(); // Siempre tener un ID válido
    }

    async get() {
      const col = _store[this.colName] || [];
      const d = col.find(x => x.id === this.id);
      return { exists: !!d, id: this.id, data: () => d ? {...d} : null };
    }

    async set(data, opts) {
      const cleaned = _clean(data);
      if (!_store[this.colName]) _store[this.colName] = [];
      const idx = _store[this.colName].findIndex(x => x.id === this.id);
      const doc = { ...cleaned, id: this.id };
      if (idx >= 0) {
        _store[this.colName][idx] = opts && opts.merge
          ? { ..._store[this.colName][idx], ...doc }
          : doc;
      } else {
        _store[this.colName].push(doc);
      }
      _saveData(this.colName);
      _notify(this.colName);
    }

    async update(data) {
      const cleaned = _clean(data);
      if (!_store[this.colName]) _store[this.colName] = [];
      const idx = _store[this.colName].findIndex(x => x.id === this.id);
      if (idx >= 0) {
        _store[this.colName][idx] = { ..._store[this.colName][idx], ...cleaned };
        _saveData(this.colName);
        _notify(this.colName);
      } else {
        // Documento no encontrado — lanzar error claro para debug
        throw new Error(`Documento '${this.id}' no encontrado en '${this.colName}'`);
      }
    }

    async delete() {
      if (!_store[this.colName]) return;
      const before = _store[this.colName].length;
      _store[this.colName] = _store[this.colName].filter(x => x.id !== this.id);
      if (_store[this.colName].length !== before) {
        _saveData(this.colName);
        _notify(this.colName);
      }
    }
  }

  // ═══ Clase MockBatch ══════════════════════════════════
  class MockBatch {
    constructor() { this._ops = []; }
    set(docRef, data)    { this._ops.push({ type: 'set',    docRef, data }); return this; }
    update(docRef, data) { this._ops.push({ type: 'update', docRef, data }); return this; }
    delete(docRef)       { this._ops.push({ type: 'delete', docRef       }); return this; }
    async commit() {
      for (const op of this._ops) {
        if (op.type === 'set')    await op.docRef.set(op.data);
        if (op.type === 'update') await op.docRef.update(op.data);
        if (op.type === 'delete') await op.docRef.delete();
      }
    }
  }

  // ── db global ─────────────────────────────────────────
  window.db = {
    collection: (name) => new MockCol(name),
    batch:      () => new MockBatch(),
  };

  // ── Auth listeners ────────────────────────────────────
  const _authListeners = [];
  window.auth = {
    onAuthStateChanged(cb) {
      _authListeners.push(cb);
      // Disparo asíncrono para que el DOM esté listo
      setTimeout(() => cb(_currentUser), 50);
      return () => {
        const i = _authListeners.indexOf(cb);
        if (i > -1) _authListeners.splice(i, 1);
      };
    },

    async signInWithEmailAndPassword(email, password) {
      const key  = email.toLowerCase().trim();
      const demo = DEMO_USERS[key];
      if (!demo || password !== DEMO_PASS) {
        const err = new Error('Credenciales inválidas.');
        err.code = 'auth/invalid-credential';
        throw err;
      }
      _currentUser = { uid: demo.uid, email: demo.email, displayName: demo.name };
      localStorage.setItem('jdemo_user', JSON.stringify(_currentUser));
      _authListeners.forEach(l => { try { l(_currentUser); } catch(e) {} });
      return { user: _currentUser };
    },

    async signOut() {
      _currentUser = null;
      localStorage.removeItem('jdemo_user');
      _authListeners.forEach(l => { try { l(null); } catch(e) {} });
    },

    get currentUser() { return _currentUser; },
  };

  // ── firebase.firestore helpers (FieldValue, Timestamp) ─
  window.firebase = window.firebase || {};
  window.firebase.firestore = {
    FieldValue: {
      serverTimestamp: () => ({ _isTS: true }),
    },
    Timestamp: {
      fromDate: (d) => ({ toDate: () => d, seconds: d.getTime() / 1000 }),
    },
  };
}
