# QuickMarket Backend

API Express con TypeScript para las operaciones que requieren privilegios (ventas y empleados).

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

## Logs y errores

- Los logs usan `pino`: JSON en producción y formato legible en desarrollo (`pino-pretty`).
- Cada petición recibe un id de correlación, que se devuelve en la cabecera `X-Request-Id`.
  Si el cliente envía un `X-Request-Id` válido, se reutiliza.
- Todos los errores pasan por `middleware/errorHandler.ts` y responden `{ "error": "...", "requestId": "..." }`.
  - Los errores esperados (`HttpError`: 400, 401, 404, 409) devuelven su mensaje.
  - Cualquier otro error responde 500 con `Error interno del servidor`; el detalle solo queda en el log.

## Endpoints

| Método | Ruta | Auth |
|---|---|---|
| GET | `/health` | No |
| POST | `/api/sales` | Bearer token |
| POST | `/api/employees` | ⚠️ Pendiente (tarea 9) |
| PATCH | `/api/employees/:id` | ⚠️ Pendiente (tarea 9) |
