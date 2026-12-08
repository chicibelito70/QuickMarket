# Base de datos (Supabase)

## Migraciones

| Archivo | Qué hace |
|---|---|
| `20261129000000_baseline.sql` | Esquema que ya usaba la app: perfiles, productos, ventas, compras, **caja** (antes no estaba en ningún script), funciones `create_sale` / `create_purchase` y políticas RLS. |
| `20261129000100_categories_tax_audit.sql` | Tarea 6: `products.category_id` (FK a `categories`), `products.tax_rate`, columnas `created_by` / `updated_at`, un registro de caja por día y restricciones (precio y stock no negativos, ITBIS entre 0 y 1). |

| `20261129000200_atomic_sale_sequences.sql` | Tarea 7: `invoice_sequences` y NCF consecutivo asignado por `create_sale` en la misma transacción; solo el backend (`service_role`) puede ejecutar `create_sale` y `create_purchase`; se quita el INSERT directo en `sales` y `sale_items`. |

| `20261129000300_search_indexes_soft_delete.sql` | Tarea 8: borrado lógico de productos (`is_deleted`, `deleted_at`, `deleted_by`), SKU único solo entre activos, índices `pg_trgm` para la búsqueda por nombre o SKU, y `create_sale` / `create_purchase` rechazan productos dados de baja. |

| `20261129000400_harden_rls.sql` | Tarea 10: RLS endurecido. Un usuario ya no puede cambiar su rol ni su estado; cada cuenta solo ve su perfil (admin/supervisor ven todos); las cuentas inactivas no leen nada; ventas, compras y caja son de solo lectura para admin/supervisor y se escriben desde el backend; `email_for_username()` para el login por usuario. |

Todas son idempotentes y **no borran datos**: se pueden aplicar sobre una base nueva o sobre
la base actual de producción, y volver a ejecutar sin errores.

### Categorías

- La fuente de verdad es `products.category_id`.
- La segunda migración crea en `categories` las categorías que existían solo como texto en
  `products.category` (sin duplicar por mayúsculas o espacios) y enlaza cada producto.
- `products.category` se conserva como copia del nombre para no romper reportes antiguos.
  La mantiene un trigger: al cambiar `category_id` o al renombrar una categoría.
- Borrar una categoría deja sus productos sin categoría (no los borra).

### ITBIS por producto

`products.tax_rate` es una fracción (0.18 = 18 %, 0.16 reducida, 0 exento), con 0.18 por defecto.
El backend lo usa al calcular cada línea de la venta; `TAX_RATE` solo se usa si un producto no tiene tasa.

### NCF y folios (tarea 7)

`create_sale` toma el siguiente número de `invoice_sequences` con bloqueo de fila, dentro de la
misma transacción que la venta. Si la venta falla (por ejemplo, sin stock), se revierte todo y
el número no se consume: no quedan huecos ni repetidos.

| `code` | Tipo | Formato |
|---|---|---|
| `T` | Ticket normal (no fiscal) | `T-00000001` |
| `B01` | Crédito fiscal | `B0100000001` |
| `B02` | Consumidor final | `B0200000001` |

Antes de emitir comprobantes reales, configura el rango que autorizó la DGII:

```sql
UPDATE invoice_sequences
SET next_number = 1, max_number = 500, valid_until = '2027-12-31'
WHERE code = 'B01';
```

Cuando se agota `max_number` o pasa `valid_until`, la venta se rechaza con un 409 y un mensaje claro.
Las ventas anteriores conservan el NCF provisional que generaba el navegador (`sequence_code` en NULL).

### Borrado lógico de productos (tarea 8)

- "Eliminar" en Inventario marca `is_deleted = true`. El producto desaparece del catálogo, del
  POS, de compras y de los reportes de inventario, pero las ventas y compras pasadas lo siguen
  mostrando con su nombre. Antes, borrar un producto con ventas fallaba por la FK de `sale_items`.
- Desde la API ya no se puede hacer `DELETE` sobre `products` (solo `service_role`).
- El SKU de un producto dado de baja queda libre para un producto nuevo.
- Para restaurar: `UPDATE products SET is_deleted = false WHERE id = '...'` (falla si su SKU ya
  lo usa otro producto activo).

### Búsqueda

`pg_trgm` (esquema `extensions`) con índices GIN parciales en `products.name` y `products.sku`
para las búsquedas `ILIKE '%texto%'` del POS y de Compras. Las pruebas verifican con `EXPLAIN`
sobre 5.000 productos que el plan usa esos índices.

### Permisos con la anon key (tarea 10)

| Tabla | Cajero | Supervisor | Admin | Cuenta inactiva / sin sesión |
|---|---|---|---|---|
| `profiles` | Lee el suyo; edita nombre y usuario | Lee todos | Lee todos | Nada |
| `products`, `categories` | Lee | Lee y escribe (sin borrar productos) | Lee y escribe | Nada |
| `sales`, `sale_items` | Nada | Lee | Lee | Nada |
| `purchases`, `cash_*` | Nada | Lee | Lee | Nada |
| `invoice_sequences` | Lee | Lee | Lee y edita | Nada |

- Rol, estado y correo de un perfil solo los cambia el backend (un trigger lo impide desde la API).
- Ventas, compras y caja solo se escriben con el backend (`service_role`).
- El login por nombre de usuario usa `email_for_username(p_username)`, que solo devuelve el correo
  de un usuario activo. Permite saber si un usuario existe; el límite de intentos se agrega en la tarea 9.
- El bucket `receipts` sigue siendo público para lectura por URL; subir archivos queda para admin/supervisor.

## Cómo aplicarlas

**Desarrollo local** (requiere [Supabase CLI](https://supabase.com/docs/guides/cli) y Docker):

```bash
supabase start
supabase db reset     # aplica migraciones + seed.sql
```

**Proyecto existente**: con `supabase link --project-ref <ref>` y `supabase db push`, o pegando
cada archivo, en orden, en el SQL Editor del dashboard.

> ⚠️ **Orden de despliegue.** La migración de la tarea 7 cambia la firma de `create_sale`:
> aplícala y despliega el backend nuevo **juntos** (en la misma ventana). Con la migración nueva y el
> backend anterior, o al revés, las ventas fallan. El backend nuevo también lee `products.tax_rate`
> (tarea 6).
>
> Si la migración avisa `Hay categorías duplicadas` o `Hay varios registros de caja para un
> mismo día`, unifica esas filas y vuelve a aplicarla para que se cree el índice único.

## Pruebas

`backend/src/db/migrations.test.ts` aplica las migraciones y el seed sobre PostgreSQL 16 en
memoria ([PGlite](https://pglite.dev)), sin Docker, y comprueba tablas, columnas, FKs, RLS,
triggers, restricciones, `create_sale` y la migración de categorías de texto. Corre con
`npm test` en `backend/` y en el CI.
