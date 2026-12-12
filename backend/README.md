# QuickMarket Backend

API Express con TypeScript para las operaciones que requieren privilegios: ventas, compras, caja y empleados.

## Configuración

Copia `.env.example` como `.env`. Al arrancar se validan las variables con zod; si falta
`SUPABASE_URL` o `SUPABASE_SERVICE_ROLE_KEY`, o alguna tiene un formato inválido, el servidor
termina con código 1 y lista qué variable falla (sin mostrar su valor).

## Scripts

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor con recarga automática |
| `npm run build` / `npm start` | Compila a `dist/` y lo ejecuta |
| `npm test` | Pruebas (Vitest + supertest, con Supabase simulado) |
| `npm run lint` | ESLint, sin advertencias permitidas |
| `npm run typecheck` | Revisión de tipos incluyendo las pruebas |
| `npm run create-admin` | Crea o actualiza el administrador (`SUPABASE_ADMIN_EMAIL` / `SUPABASE_ADMIN_PASSWORD`) |
| `npm run list-profiles` | Lista los perfiles con su rol y estado |

## Logs y errores

- Los logs usan `pino`: JSON en producción y formato legible en desarrollo (`pino-pretty`).
- Cada petición recibe un id de correlación, que se devuelve en la cabecera `X-Request-Id`.
  Si el cliente envía un `X-Request-Id` válido, se reutiliza.
- Todos los errores pasan por `middleware/errorHandler.ts` y responden `{ "error": "...", "requestId": "..." }`.
  - Los errores esperados (`HttpError`: 400, 401, 403, 404, 409) devuelven su mensaje.
  - Los errores de validación (400) incluyen `details: [{ path, message }]`.
  - Los `RAISE EXCEPTION` de las funciones SQL (`create_sale`, `create_purchase`) responden 409 con su mensaje.
  - Cualquier otro error responde 500 con `Error interno del servidor`; el detalle solo queda en el log.

## Cálculo de ventas

`POST /api/sales` recibe solo `items: [{ product_id, quantity }]`, el método de pago y los
datos del comprobante. Los precios se leen de `products` y `services/saleCalculator.ts`
calcula subtotal, ITBIS (`TAX_RATE`, 18 % por defecto, redondeado por línea) y total.
Cualquier `price`, `subtotal`, `tax` o `total` que envíe el cliente se ignora.
Cada línea usa el ITBIS de su producto (`products.tax_rate`).

La función SQL `create_sale` valida el stock, asigna el NCF consecutivo según el tipo de
comprobante (`T-…`, `B01…`, `B02…`), registra la venta y descuenta el inventario en una sola
transacción. Solo `service_role` puede ejecutarla, así que las ventas pasan siempre por este endpoint.

La respuesta incluye `saleId`, `ncf` y los montos registrados para imprimir el ticket.

## CORS y límite de peticiones

- `CORS_ORIGINS`: orígenes del frontend permitidos, separados por coma
  (`https://pos.quickmarket.do,http://localhost:5173`). Es obligatoria en producción; un origen
  que no está en la lista recibe 403. Sin la variable (solo en desarrollo) se acepta cualquier
  origen para poder usar el POS desde el celular en la red local.
- Límite por IP en `/api`: 600 peticiones cada 15 minutos. Crear o editar empleados: 30 cada 15
  minutos. Al pasarlo responde 429 con las cabeceras `RateLimit-*`. `/health` no cuenta.
- `TRUST_PROXY`: número de proxies delante del servidor (por ejemplo `1` detrás de un balanceador),
  para que el límite use la IP real del cliente.

## Autenticación

`authenticate` valida el Bearer token, carga el perfil y rechaza cuentas sin perfil o inactivas (403).
`requireRole([...])` limita la ruta a los roles indicados.
Un admin no puede desactivar su propia cuenta ni quitarse el rol de administrador (400).

## Endpoints

| Método | Ruta | Roles |
|---|---|---|
| GET | `/health` | Público |
| POST | `/api/sales` | admin, supervisor, cashier |
| POST | `/api/employees` | admin |
| PATCH | `/api/employees/:id` | admin |
| GET | `/api/cash/status` | admin, supervisor, cashier |
| POST | `/api/cash/update` | admin, supervisor |
| POST | `/api/cash/move` | admin, supervisor |
| POST | `/api/cash/close-shift` | admin, supervisor, cashier |
| GET | `/api/purchases` | admin, supervisor |
| POST | `/api/purchases` | admin, supervisor |
| GET | `/api/purchases/product/:id/history` | admin, supervisor |
