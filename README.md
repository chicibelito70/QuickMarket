# 🛒 QuickMarket - Minimarket Management System (v1.0)

**QuickMarket** es una solución profesional e integral para la gestión administrativa y operativa de minimercados. Esta primera versión (v1.0) se enfoca en la robustez de los procesos de facturación, control de inventario y administración de personal con seguridad basada en roles (RBAC).

---

## 🚀 Características Principales (V1.0)

### 🧾 Facturación y Ventas (POS)
- **Operación en Tiempo Real**: Proceso de venta optimizado con búsqueda rápida de productos.
- **Guardias de Stock**: Validación automática de inventario antes de facturar (Evita ventas con stock 0).
- **Recibos Térmicos**: Generación de tickets en formato PDF listos para impresión térmica, incluyendo fecha, hora, desglose de impuestos y método de pago.
- **Sincronización Atómica**: Descuento automático de inventario al completar cada venta.

### 📦 Gestión de Inventario y Categorías
- **Categorización Dinámica**: Sistema de categorías 100% gestionable desde el panel administrativo.
- **CRUD de Productos**: Interfaz intuitiva para registrar, editar y monitorear productos con SKUs únicos.
- **Alertas de Reposición**: Indicadores visuales para productos con stock crítico o agotados.

### 🛡️ Seguridad, Roles (RBAC) y Configuración
- **Administrador**: Control total sobre empleados, inventario, reportes financieros y **Configuración del Sistema** (`/settings`).
- **Supervisor**: Gestión de inventario y auditoría de reportes (permisos configurables desde `/settings`).
- **Cajero**: Acceso a Facturación, Caja y Clientes/Fiado (permisos configurables desde `/settings`).
- **Control de Acceso**: Capacidad de activar/desactivar cuentas de usuario de forma instantánea.
- **Panel de Configuración (`/settings`)**: Personalización de datos del negocio (nombre, RNC, teléfono, dirección, pie de recibo), tasa de ITBIS (incluyendo `0 %` para colmados), turno de caja obligatorio para facturar, impresión automática de PDF y habilitación de NCF (DGII).

### 🤝 Clientes y Fiado (Cuentas por Cobrar)
- **Gestión de Clientes (`/customers`)**: Registro de clientes frecuentes, control de saldo pendiente, registro de fiados y abonos.

### 💵 Caja y Facturación Rápida (POS)
- **Atajos de Caja**: Foco automático al buscador de código de barras tras cada venta y tecla rápida `F2` para confirmar.
- **Arqueo de Turno**: Validación de turno abierto antes de facturar y cálculo de sobrante/faltante al cerrar turno.

### 📊 Inteligencia de Negocio
- **Dashboard Analítico**: Métricas de ingresos totales, promedio de ticket y transacciones.
- **Gráfica de Tendencia**: Visualización de ventas de los últimos 7 días.
- **Reportes Avanzados**: Exportación a PDF y Excel de historiales de venta y estados de salud del inventario.

---

## 🛠️ Stack Tecnológico

### Frontend
- **React 18 + TypeScript**: Para una interfaz de usuario tipada y mantenible.
- **Tailwind CSS**: Estilo moderno, responsivo y con soporte para **Modo Oscuro**.
- **Zustand**: Gestión de estado global simplificada (Auth, Billing, Theme).
- **Lucide React**: Biblioteca de iconos premium.
- **Recharts**: Gráfica de tendencias de venta.

### Backend & Database
- **Node.js + Express**: API intermedia para operaciones privilegiadas (creación de usuarios).
- **Supabase**: Backend-as-a-Service para base de datos PostgreSQL, Autenticación y RLS (Row Level Security).
- **Supabase Admin SDK**: Utilizado en el backend para la gestión segura de cuentas de empleados.

---

## 📂 Estructura del Proyecto

```text
QuickMarket/
├── frontend/             # Aplicación React + Vite
│   ├── src/
│   │   ├── components/   # Componentes reutilizables (billing/, inventory/, employees/, Toaster)
│   │   ├── pages/        # Páginas principales (Dashboard, Billing, etc.)
│   │   ├── services/     # Acceso a datos: Supabase y API (products, categories, sales, employees)
│   │   ├── store/        # Estado global con Zustand (auth, carrito, tema, toasts)
│   │   ├── types/        # Tipos compartidos (Product, Sale, Employee...)
│   │   ├── utils/        # Cálculo de totales y generación de PDF
│   │   └── lib/          # Clientes (Supabase, API), configuración, errores y búsqueda
├── backend/              # API Express (Middlewares y Controladores)
│   ├── src/
│   │   ├── controllers/  # Lógica de negocio (Creación empleados, Ventas)
│   │   ├── routes/       # Definición de Endpoints
│   │   └── lib/          # Conexión con Supabase Service Role
└── supabase/             # Migraciones SQL, seed y configuración de Supabase CLI
```

---

## ⚙️ Configuración del Entorno

### 1. Variables de Entorno (.env)

Cada proyecto incluye un `.env`. Completa los valores necesarios en cada uno.

**Frontend (`/frontend/.env`):**
```env
VITE_SUPABASE_URL=tu_url_supabase
VITE_SUPABASE_ANON_KEY=tu_clave_anon_supabase
VITE_API_URL=http://localhost:3000   # opcional; si falta, usa el host actual en el puerto 3000
VITE_TAX_RATE=0.18                   # opcional; fracción entre 0 y 1, por defecto 0.18 (ITBIS 18 %)
```

**Backend (`/backend/.env`):**
```env
SUPABASE_URL=tu_url_supabase
SUPABASE_SERVICE_ROLE_KEY=tu_clave_servicio_supabase
SUPABASE_ADMIN_EMAIL=admin@quickmarket.com
SUPABASE_ADMIN_PASSWORD=tu_clave_admin_segura
PORT=3000
```

### 2. Instalación y Ejecución

**Levantar Backend:**
```bash
cd backend
npm install
npm run dev
```

**Levantar Frontend:**
```bash
cd frontend
npm install
npm run dev
```

**Pruebas del Backend:**
```bash
cd backend
npm test          # pruebas
npm run lint
npm run typecheck
```

**Pruebas del Frontend:**
```bash
cd frontend
npm test          # una ejecución (la que corre el CI)
npm run test:watch
```

---

## 📝 Base de Datos (PostgreSQL)

El esquema está en migraciones versionadas en `supabase/migrations` (ver [`supabase/README.md`](supabase/README.md)).
En local: `supabase start` y `supabase db reset` (migraciones + datos de ejemplo de `supabase/seed.sql`).

Tablas principales:
- `profiles`: roles, nombres y estado de acceso de los usuarios.
- `categories`: clasificación de productos.
- `products`: catálogo con precio, stock, stock mínimo, `category_id` e ITBIS (`tax_rate`).
- `sales` / `sale_items`: ventas con totales, comprobante (NCF) y su detalle.
- `purchases` / `purchase_items`: compras a proveedores.
- `cash_control` / `cash_movements`: caja del día y sus movimientos.

---

## 🔒 Seguridad

- **Base de datos:** RLS en todas las tablas. Un usuario no puede cambiar su rol ni su estado; las
  cuentas inactivas no leen nada; ventas, compras y caja solo se escriben desde el backend.
  Detalle por rol en [`supabase/README.md`](supabase/README.md).
- **API:** token de Supabase en cada petición, rol por ruta, validación con zod, totales y NCF
  calculados en el servidor, CORS con lista de orígenes, límite de peticiones por IP y cabeceras
  de `helmet` (CSP que bloquea todo contenido: es una API JSON).
- **CI:** lint, tipos, pruebas (incluidas las de SQL y RLS sobre PostgreSQL en memoria), build,
  `npm audit` (falla con vulnerabilidades altas o críticas en producción), comprobación de que el
  bundle no contiene la service role key, y escaneo de secretos con gitleaks en todo el historial.

**Vulnerabilidades moderadas conocidas** (no bloquean el CI):
- Backend: `qs` (dependencia de Express), ataques de denegación de servicio con formatos de array
  que la API no usa (solo recibe JSON).
- Frontend: `glob`/`minimatch` dentro de `write-excel-file` (ReDoS con patrones de archivo); no se
  ejecutan con datos del usuario.

`xlsx` (SheetJS) se reemplazó por `write-excel-file` porque la versión de npm tiene vulnerabilidades
altas sin arreglo. `jspdf` se actualizó a la 4 (y `jspdf-autotable` a la 5) para corregir `dompurify`.

## 🚢 Checklist de despliegue

**Antes de cada despliegue**
- [ ] El CI de la rama está en verde (incluidos *Audit dependencies* y *Secret scan*).
- [ ] Respaldo de la base: en Supabase, *Database → Backups* (o `pg_dump`) antes de aplicar migraciones.

**Base de datos (Supabase)**
- [ ] Aplicar las migraciones pendientes de `supabase/migrations`, **en orden**
      (`supabase db push`, o cada archivo en el SQL Editor).
- [ ] Desplegar el backend **en la misma ventana** que las migraciones: `create_sale` cambió de firma en la tarea 7.
- [ ] Si la migración avisa de categorías duplicadas o de varios registros de caja en un mismo día,
      unificarlos y volver a aplicarla.
- [ ] Configurar en `invoice_sequences` el rango autorizado por la DGII (`next_number`, `max_number`, `valid_until`).

**Backend**
- [ ] `NODE_ENV=production`.
- [ ] `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY` como secretos del servidor, nunca en el repositorio ni en el frontend.
- [ ] `CORS_ORIGINS` con la URL exacta del frontend (obligatoria en producción; sin ella el servidor no arranca).
- [ ] `TRUST_PROXY=1` si hay un balanceador o proxy delante.
- [ ] `TAX_RATE` coincide con `VITE_TAX_RATE` del frontend.
- [ ] Servido solo por HTTPS.

**Frontend**
- [ ] `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (la clave pública *anon*, no la service role) y `VITE_API_URL`.
- [ ] Servido por HTTPS: la cámara del POS no funciona en HTTP fuera de `localhost`.

**Después de desplegar**
- [ ] `GET /health` responde `ok`.
- [ ] Prueba de humo: login de admin, crear un cajero, venta con ticket y con crédito fiscal, cierre de caja.
- [ ] Desde la consola del navegador como cajero, `supabase.from('profiles').update({ role: 'admin' })` debe fallar.
- [ ] Cambiar la contraseña del admin inicial.

**Si una clave se expuso** (en un commit, un log o un chat)
- [ ] Rotarla en Supabase (*Project Settings → API*), actualizar los secretos del servidor y redesplegar.
- [ ] Borrarla del historial no basta: una clave publicada se considera comprometida.

## 📝 Versión Actual: 1.0 (Lanzamiento Final)
Este proyecto ha sido desarrollado siguiendo estándares de código limpio y una arquitectura orientada a la seguridad del administrador.

**QuickMarket v1.0 - Desarrollado con 🚀 y Antigravity AI.**
