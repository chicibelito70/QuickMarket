# Base de datos (Supabase)

## Migraciones

| Archivo | Qué hace |
|---|---|
| `20261129000000_baseline.sql` | Esquema que ya usaba la app: perfiles, productos, ventas, compras, **caja** (antes no estaba en ningún script), funciones `create_sale` / `create_purchase` y políticas RLS. |
| `20261129000100_categories_tax_audit.sql` | Tarea 6: `products.category_id` (FK a `categories`), `products.tax_rate`, columnas `created_by` / `updated_at`, un registro de caja por día y restricciones (precio y stock no negativos, ITBIS entre 0 y 1). |

Las dos son idempotentes y **no borran datos**: se pueden aplicar sobre una base nueva o sobre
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

## Cómo aplicarlas

**Desarrollo local** (requiere [Supabase CLI](https://supabase.com/docs/guides/cli) y Docker):

```bash
supabase start
supabase db reset     # aplica migraciones + seed.sql
```

**Proyecto existente**: con `supabase link --project-ref <ref>` y `supabase db push`, o pegando
cada archivo, en orden, en el SQL Editor del dashboard.

> ⚠️ Aplica las migraciones **antes** de desplegar el backend de esta rama: el cálculo de ventas
> lee `products.tax_rate`.
>
> Si la migración avisa `Hay categorías duplicadas` o `Hay varios registros de caja para un
> mismo día`, unifica esas filas y vuelve a aplicarla para que se cree el índice único.

## Pruebas

`backend/src/db/migrations.test.ts` aplica las migraciones y el seed sobre PostgreSQL 16 en
memoria ([PGlite](https://pglite.dev)), sin Docker, y comprueba tablas, columnas, FKs, RLS,
triggers, restricciones, `create_sale` y la migración de categorías de texto. Corre con
`npm test` en `backend/` y en el CI.
