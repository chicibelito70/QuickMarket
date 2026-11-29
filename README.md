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

### 🛡️ Seguridad y Roles (RBAC)
- **Administrador**: Control total sobre empleados, inventario y reportes financieros.
- **Supervisor**: Gestión de inventario y auditoría de reportes (sin acceso a personal).
- **Cajero**: Acceso restringido únicamente a Facturación y Dashboard básico.
- **Control de Acceso**: Capacidad de activar/desactivar cuentas de usuario de forma instantánea.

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

Cada proyecto incluye un `.env.example`. Cópialo como `.env` y completa los valores.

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

## 📝 Versión Actual: 1.0 (Lanzamiento Final)
Este proyecto ha sido desarrollado siguiendo estándares de código limpio y una arquitectura orientada a la seguridad del administrador.

**QuickMarket v1.0 - Desarrollado con 🚀 y Antigravity AI.**
