// =====================================================
// JIRETH J.C. — Autenticación y Gestión de Roles
// =====================================================

let currentUser = null;
let currentUserRole = null;
let currentUserName = null;

// ─── Inicializar Auth Listener ─────────────────────
function initAuth(onReady) {
  auth.onAuthStateChanged(async (user) => {
    if (user) {
      try {
        // Obtener datos del usuario desde Firestore
        const userDoc = await db.collection('users').doc(user.uid).get();
        if (userDoc.exists) {
          const userData = userDoc.data();
          currentUser     = user;
          currentUserRole = userData.role || 'cashier';
          currentUserName = userData.name || user.email.split('@')[0];
        } else {
          // Si no existe en Firestore, crear perfil básico
          currentUser     = user;
          currentUserRole = 'cashier';
          currentUserName = user.email.split('@')[0];
          await db.collection('users').doc(user.uid).set({
            email: user.email,
            role: 'cashier',
            name: user.email.split('@')[0],
            createdAt: firebase.firestore.FieldValue.serverTimestamp()
          });
        }
        if (onReady) onReady(currentUser, currentUserRole);
      } catch (err) {
        console.error('Error al obtener datos del usuario:', err);
        await auth.signOut();
        redirectToLogin();
      }
    } else {
      currentUser     = null;
      currentUserRole = null;
      currentUserName = null;
      if (onReady) onReady(null, null);
    }
  });
}

// ─── Login con Email/Password ─────────────────────
async function loginWithEmail(email, password) {
  const result = { success: false, error: null };
  try {
    await auth.signInWithEmailAndPassword(email, password);
    result.success = true;
  } catch (err) {
    result.error = mapAuthError(err.code);
  }
  return result;
}

// ─── Logout ────────────────────────────────────────
async function logout() {
  try {
    await auth.signOut();
    redirectToLogin();
  } catch (err) {
    console.error('Error al cerrar sesión:', err);
  }
}

// ─── Guardia de página (app.html) ─────────────────
// Llamar al inicio de app.html para verificar sesión
function requireAuth(onSuccess) {
  showLoading();
  auth.onAuthStateChanged(async (user) => {
    if (!user) {
      redirectToLogin();
      return;
    }
    try {
      const userDoc = await db.collection('users').doc(user.uid).get();
      if (userDoc.exists) {
        const userData = userDoc.data();
        currentUser     = user;
        currentUserRole = userData.role || 'cashier';
        currentUserName = userData.name || user.email.split('@')[0];
      } else {
        currentUser     = user;
        currentUserRole = 'cashier';
        currentUserName = user.email.split('@')[0];
      }
      hideLoading();
      setupUserUI();
      if (onSuccess) onSuccess(currentUser, currentUserRole);
    } catch (err) {
      console.error('Error requireAuth:', err);
      redirectToLogin();
    }
  });
}

// ─── Configurar UI según rol ───────────────────────
function setupUserUI() {
  // Nombre y avatar del usuario
  const nameEl = document.getElementById('user-display-name');
  const roleEl = document.getElementById('user-display-role');
  const avatarEl = document.getElementById('user-avatar');

  const initial = (currentUserName || 'U')[0].toUpperCase();
  if (nameEl) nameEl.textContent = currentUserName || 'Usuario';
  if (roleEl) roleEl.textContent = currentUserRole === 'admin' ? 'Administrador' : 'Cajero';
  if (avatarEl) avatarEl.textContent = initial;

  // Mostrar/ocultar elementos solo para admin
  const adminOnlyItems = document.querySelectorAll('[data-admin-only="true"]');
  adminOnlyItems.forEach(el => {
    el.style.display = isAdmin() ? '' : 'none';
  });
}

// ─── Verificación de rol ───────────────────────────
function isAdmin() {
  return currentUserRole === 'admin';
}

function requireAdmin() {
  if (!isAdmin()) {
    showToast('No tienes permiso para esta acción. Solo administradores.', 'error');
    return false;
  }
  return true;
}

// ─── Redireccion ───────────────────────────────────
function redirectToLogin() {
  window.location.href = 'index.html';
}

function redirectToApp() {
  window.location.href = 'app.html';
}

// ─── Mapeo de errores Firebase Auth ───────────────
function mapAuthError(code) {
  const errors = {
    'auth/user-not-found':       'No existe una cuenta con ese correo.',
    'auth/wrong-password':       'Contraseña incorrecta.',
    'auth/invalid-email':        'Correo electrónico inválido.',
    'auth/user-disabled':        'Esta cuenta ha sido desactivada.',
    'auth/too-many-requests':    'Demasiados intentos. Intenta más tarde.',
    'auth/network-request-failed': 'Sin conexión a Internet.',
    'auth/invalid-credential':   'Credenciales inválidas. Verifica tu correo y contraseña.',
  };
  return errors[code] || 'Error de autenticación. Intenta de nuevo.';
}
