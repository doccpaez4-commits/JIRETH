// =====================================================
// JIRETH J.C. — Configuración de Firebase
// =====================================================
// INSTRUCCIONES:
// 1. Ve a https://console.firebase.google.com
// 2. Selecciona tu proyecto → ⚙️ Configuración → Tus apps
// 3. Copia el objeto firebaseConfig y pégalo abajo
// =====================================================

const firebaseConfig = {
  apiKey:            "REEMPLAZAR_CON_TU_API_KEY",
  authDomain:        "REEMPLAZAR_CON_TU_AUTH_DOMAIN",
  projectId:         "REEMPLAZAR_CON_TU_PROJECT_ID",
  storageBucket:     "REEMPLAZAR_CON_TU_STORAGE_BUCKET",
  messagingSenderId: "REEMPLAZAR_CON_TU_SENDER_ID",
  appId:             "REEMPLAZAR_CON_TU_APP_ID"
};

// ── Detectar si es modo demo (config con placeholders) ──
window.DEMO_MODE = firebaseConfig.apiKey.startsWith('REEMPLAZAR');

if (!window.DEMO_MODE) {
  // ── Conexión real a Firebase ─────────────────────────
  if (!firebase.apps.length) {
    firebase.initializeApp(firebaseConfig);
  }
  var db   = firebase.firestore();
  var auth = firebase.auth();

  // Persistencia offline
  db.enablePersistence({ synchronizeTabs: true })
    .catch(err => {
      if (err.code === 'failed-precondition') {
        console.warn('Persistencia offline: múltiples tabs abiertas.');
      } else if (err.code === 'unimplemented') {
        console.warn('Persistencia offline no soportada en este navegador.');
      }
    });
}
// Si DEMO_MODE = true → demo-mode.js se encarga de db y auth
