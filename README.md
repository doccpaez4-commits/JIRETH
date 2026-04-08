# 🍽️ Sistema de Gestión — Jireth J.C.

> Sistema contable y punto de venta profesional para restaurante, con Firebase como backend.

---

## 🚀 Configuración Inicial de Firebase

### 1. Crear Proyecto en Firebase
1. Ve a [Firebase Console](https://console.firebase.google.com)
2. Crea un nuevo proyecto (o usa el existente)
3. Asigna un nombre al proyecto

### 2. Habilitar Authentication
1. Firebase Console → **Authentication** → Comenzar
2. Pestaña **Sign-in method**
3. Habilita **Correo electrónico/contraseña**

### 3. Crear Base de Datos Firestore
1. Firebase Console → **Firestore Database** → Crear base de datos
2. Selecciona ubicación (recomendado: `us-east1` o `southamerica-east1`)
3. Inicia en **modo de producción**

### 4. Configurar Reglas de Seguridad
1. En Firestore → **Reglas**
2. Copia y pega el contenido de `firestore.rules`
3. Haz clic en **Publicar**

### 5. Conectar tu App
1. Firebase Console → Configuración del proyecto (⚙️) → **Tus apps**
2. Agrega una **app web** (+)
3. Copia el objeto `firebaseConfig`
4. Pega los valores en **`firebase-config.js`** (reemplaza los placeholders)

```javascript
// Ejemplo de cómo quedaría firebase-config.js:
const firebaseConfig = {
  apiKey:            "AIzaSyXXXXXXXXXXXX",
  authDomain:        "mi-restaurante.firebaseapp.com",
  projectId:         "mi-restaurante",
  storageBucket:     "mi-restaurante.appspot.com",
  messagingSenderId: "123456789",
  appId:             "1:123456789:web:abcdef"
};
```

---

## 👥 Crear Usuarios

### Crear usuario en Firebase Auth
1. Firebase Console → **Authentication** → **Usuarios** → Agregar usuario
2. Ingresa correo y contraseña

### Asignar rol de Administrador
1. Firebase Console → **Firestore** → colección `users`
2. Encuentra el documento del usuario (busca por UID que aparece en Authentication)
3. Si no existe, créalo manualmente con:
   ```json
   {
     "email": "admin@turestaurante.com",
     "name": "Nombre del Admin",
     "role": "admin",
     "createdAt": [timestamp]
   }
   ```
4. Para cajeros, el campo `role` debe ser `"cashier"`

---

## 🔒 Seguridad en Repositorio Público

Las API keys de Firebase **son seguras en repositorios públicos** porque:
- Firebase está diseñado para que las credenciales sean públicas
- La seguridad real la proveen las **Reglas de Firestore** (ver `firestore.rules`)
- Los datos están protegidos: nadie puede leer/escribir sin autenticarse con tu Firebase Auth

**Medidas adicionales recomendadas:**
1. En Firebase Console → **API Keys** → Restringe el API key a tu dominio
2. En Authentication → **Authorized domains** → Solo agrega dominios de confianza
3. Mantén las reglas de Firestore actualizadas

---

## 📁 Estructura del Proyecto

```
jireth-pos/
├── index.html           # Página de login
├── app.html             # Aplicación principal
├── firebase-config.js   # Configuración Firebase (personalizar)
├── firestore.rules      # Reglas de seguridad (aplicar en consola)
├── css/
│   ├── main.css         # Sistema de diseño base
│   ├── pos.css          # Estilos del punto de venta
│   └── admin.css        # Estilos del dashboard admin
├── js/
│   ├── utils.js         # Utilidades compartidas
│   ├── auth.js          # Autenticación y roles
│   ├── pos.js           # Módulo POS/Ventas
│   ├── inventory.js     # Módulo Inventario
│   ├── purchases.js     # Módulo Compras
│   └── reports.js       # Módulo Reportes/KPIs
└── README.md
```

---

## ✅ Funcionalidades por Rol

| Funcionalidad            | Cajero | Admin |
|--------------------------|:------:|:-----:|
| Registrar ventas (POS)   |   ✅   |  ✅   |
| Registrar compras        |   ✅   |  ✅   |
| Ver inventario           |   ✅   |  ✅   |
| Editar productos/precios |   ❌   |  ✅   |
| Ver Reportes & KPIs      |   ❌   |  ✅   |
| Exportar CSV/reportes    |   ❌   |  ✅   |
| Gestionar usuarios       |   ❌   |  ✅   |
| Eliminar registros       |   ❌   |  ✅   |

---

## 🌐 Despliegue

### Opción A: Firebase Hosting (Recomendado)
```bash
npm install -g firebase-tools
firebase login
firebase init hosting
firebase deploy
```

### Opción B: GitHub Pages
1. Sube el repo a GitHub
2. Settings → Pages → Branch: main / folder: root
3. El sitio estará disponible en `https://tuusuario.github.io/jireth-pos/`

---

## 💡 Productos Iniciales

Al primer inicio de sesión, el sistema carga automáticamente los productos del menú original de Jireth J.C. Puedes agregar, editar precios y desactivar productos desde el módulo **Inventario** (rol Admin).

---

**v4.0** · Desarrollado con Firebase + Vanilla JS · Restaurante Jireth J.C.
