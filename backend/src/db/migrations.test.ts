import { describe, it, expect, beforeAll } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { applyMigration, applySeed, columnsOf, createDb, createUser, migrationFiles, pgError } from '../test/migrationDb';

/**
 * Columnas que el código (backend y frontend) lee o escribe.
 * Si una migración las quita o renombra, esta prueba avisa.
 */
const COLUMNS_USED_BY_CODE: Record<string, string[]> = {
  profiles: ['id', 'email', 'username', 'full_name', 'role', 'is_active', 'created_at', 'updated_at'],
  categories: ['id', 'name', 'created_by', 'created_at', 'updated_at'],
  products: ['id', 'name', 'sku', 'category', 'category_id', 'price', 'stock', 'min_stock', 'tax_rate', 'created_by', 'updated_at'],
  sales: ['id', 'user_id', 'customer_name', 'customer_rnc', 'ncf', 'invoice_type', 'subtotal', 'tax_amount', 'total_amount', 'payment_method', 'created_at'],
  sale_items: ['id', 'sale_id', 'product_id', 'quantity', 'unit_price', 'total_price'],
  purchases: ['id', 'user_id', 'supplier_name', 'total_cost', 'receipt_url', 'created_at'],
  purchase_items: ['id', 'purchase_id', 'product_id', 'quantity', 'unit_cost', 'total_cost', 'created_at'],
  cash_control: ['id', 'date', 'opening_balance', 'petty_cash', 'status', 'closed_at', 'real_cash_total', 'difference', 'created_by', 'updated_at'],
  cash_movements: ['id', 'cash_control_id', 'type', 'amount', 'description', 'created_by', 'created_at'],
};

describe('migraciones de Supabase', () => {
  it('existen y tienen prefijo de fecha para aplicarse en orden', () => {
    const files = migrationFiles();
    expect(files.length).toBeGreaterThanOrEqual(2);
    for (const f of files) expect(f).toMatch(/^\d{14}_[a-z0-9_]+\.sql$/);
  });

  it('no contienen DROP TABLE ni TRUNCATE (no deben borrar datos)', async () => {
    const { readFileSync } = await import('node:fs');
    const { join } = await import('node:path');
    const { MIGRATIONS_DIR } = await import('../test/migrationDb');
    for (const f of migrationFiles()) {
      const sql = readFileSync(join(MIGRATIONS_DIR, f), 'utf8');
      expect(sql, f).not.toMatch(/\bDROP\s+TABLE\b|\bTRUNCATE\b/i);
    }
  });

  describe('en una base nueva', () => {
    let db: PGlite;
    beforeAll(async () => { db = await createDb({ seed: true }); });

    it('crean todas las tablas y columnas que usa el código', async () => {
      for (const [table, columns] of Object.entries(COLUMNS_USED_BY_CODE)) {
        expect(await columnsOf(db, table), table).toEqual(expect.arrayContaining(columns));
      }
    });

    it('activan RLS en todas las tablas', async () => {
      const { rows } = await db.query<{ relname: string; relrowsecurity: boolean }>(
        `SELECT relname, relrowsecurity FROM pg_class
         WHERE relnamespace = 'public'::regnamespace AND relkind = 'r'`,
      );
      for (const r of rows) expect(r.relrowsecurity, r.relname).toBe(true);
      expect(rows.map(r => r.relname)).toEqual(expect.arrayContaining(Object.keys(COLUMNS_USED_BY_CODE)));
    });

    it('products.category_id es una FK a categories', async () => {
      const { rows } = await db.query<{ ref: string }>(
        `SELECT confrelid::regclass::text AS ref FROM pg_constraint
         WHERE conrelid = 'public.products'::regclass AND contype = 'f'`,
      );
      expect(rows.map(r => r.ref)).toContain('categories');
    });

    it('el seed crea categorías y productos enlazados, y se puede repetir sin duplicar', async () => {
      await applySeed(db);
      const { rows } = await db.query<{ categories: number; products: number; unlinked: number }>(
        `SELECT (SELECT count(*)::int FROM categories) AS categories,
                (SELECT count(*)::int FROM products) AS products,
                (SELECT count(*)::int FROM products WHERE category_id IS NULL) AS unlinked`,
      );
      expect(rows[0]).toEqual({ categories: 6, products: 6, unlinked: 0 });
    });

    it('el trigger mantiene products.category con el nombre de la categoría', async () => {
      const { rows } = await db.query<{ category: string }>(`SELECT category FROM products WHERE sku = '750100'`);
      expect(rows[0].category).toBe('Lácteos');

      await db.exec(`UPDATE categories SET name = 'Lácteos y Huevos' WHERE name = 'Lácteos'`);
      const renamed = await db.query<{ category: string }>(`SELECT category FROM products WHERE sku = '750100'`);
      expect(renamed.rows[0].category).toBe('Lácteos y Huevos');
    });

    it('borrar una categoría deja sus productos sin categoría (no los borra)', async () => {
      await db.exec(`DELETE FROM categories WHERE name = 'Bebidas'`);
      const { rows } = await db.query<{ category_id: string | null; category: string | null }>(
        `SELECT category_id, category FROM products WHERE sku = '750600'`,
      );
      expect(rows[0]).toEqual({ category_id: null, category: null });
    });

    it('no permite categorías repetidas aunque cambien mayúsculas o espacios', async () => {
      const err = await pgError(db.exec(`INSERT INTO categories (name) VALUES ('  granos ')`));
      expect(err.code).toBe('23505');
    });

    it('rechaza ITBIS fuera de 0..1, precio negativo y stock negativo', async () => {
      const insert = (tax: number, price: number, stock: number) =>
        db.query('INSERT INTO products (name, sku, tax_rate, price, stock) VALUES ($1, $2, $3, $4, $5)',
          ['X', `sku-${tax}-${price}-${stock}`, tax, price, stock]);
      expect((await pgError(insert(1.5, 1, 1))).code).toBe('23514'); // fuera del CHECK 0..1
      expect((await pgError(insert(18, 1, 1))).code).toBe('22003');  // ni cabe en NUMERIC(5,4)
      expect((await pgError(insert(0.18, -1, 1))).code).toBe('23514');
      expect((await pgError(insert(0.18, 1, -1))).code).toBe('23514');
    });

    it('permite un solo registro de caja por día', async () => {
      await db.exec(`INSERT INTO cash_control (date) VALUES ('2026-11-28')`);
      const err = await pgError(db.exec(`INSERT INTO cash_control (date) VALUES ('2026-11-28')`));
      expect(err.code).toBe('23505');
    });

    it('al crear un usuario en Auth se crea su perfil como cajero', async () => {
      const id = await createUser(db, 'nuevo@market.com');
      const { rows } = await db.query<{ role: string; email: string }>('SELECT role, email FROM profiles WHERE id = $1', [id]);
      expect(rows[0]).toEqual({ role: 'cashier', email: 'nuevo@market.com' });
    });

    it('created_by toma el usuario de la sesión (auth.uid())', async () => {
      const id = await createUser(db, 'auditor@market.com', 'admin');
      await db.query(`SELECT set_config('request.jwt.claim.sub', $1, false)`, [id]);
      await db.exec(`INSERT INTO categories (name) VALUES ('Auditoría')`);
      await db.query(`SELECT set_config('request.jwt.claim.sub', '', false)`);

      const { rows } = await db.query<{ created_by: string }>(`SELECT created_by FROM categories WHERE name = 'Auditoría'`);
      expect(rows[0].created_by).toBe(id);
    });
  });

  describe('create_sale', () => {
    let db: PGlite;
    let userId: string;
    let productId: string;

    beforeAll(async () => {
      db = await createDb({ seed: true });
      userId = await createUser(db, 'cajero@market.com');
      productId = (await db.query<{ id: string }>(`SELECT id FROM products WHERE sku = '750200'`)).rows[0].id; // stock 8
    });

    const sell = (quantity: number) =>
      db.query<{ create_sale: string }>(
        `SELECT create_sale($1, $2::jsonb, 10, 1.8, 11.8, 'cash', NULL, 'normal', 'Venta Mostrador', NULL)`,
        [userId, JSON.stringify([{ product_id: productId, quantity, unit_price: 2.1, total_price: 2.1 * quantity }])],
      );
    const stock = async () => (await db.query<{ stock: number }>('SELECT stock FROM products WHERE id = $1', [productId])).rows[0].stock;
    const salesCount = async () => (await db.query<{ n: number }>('SELECT count(*)::int AS n FROM sales')).rows[0].n;

    it('registra la venta y descuenta el stock', async () => {
      const { rows } = await sell(3);
      expect(rows[0].create_sale).toMatch(/^[0-9a-f-]{36}$/);
      expect(await stock()).toBe(5);
    });

    it('sin stock suficiente falla con P0001 y no deja nada registrado', async () => {
      const before = await salesCount();
      const err = await pgError(sell(99));
      expect(err.code).toBe('P0001');
      expect(err.message).toMatch(/Stock insuficiente/);
      expect(await stock()).toBe(5);
      expect(await salesCount()).toBe(before);
    });
  });

  describe('sobre una base existente', () => {
    it('se pueden volver a aplicar sin errores (idempotentes)', async () => {
      const db = await createDb({ seed: true });
      for (const f of migrationFiles()) await applyMigration(db, f);
      const { rows } = await db.query<{ n: number }>('SELECT count(*)::int AS n FROM products');
      expect(rows[0].n).toBe(6);
    });

    it('pasan las categorías escritas como texto a la tabla y enlazan los productos', async () => {
      const [baseline, ...rest] = migrationFiles();
      const db = await createDb({ migrations: [baseline] });
      // Datos como los de producción: categoría como texto, con variaciones.
      await db.exec(`
        INSERT INTO products (name, sku, category, price, stock) VALUES
          ('Leche', 'a1', 'Lácteos', 1, 1),
          ('Yogur', 'a2', ' lácteos ', 1, 1),
          ('Arroz', 'a3', 'Granos', 1, 1),
          ('Sin categoría', 'a4', NULL, 1, 1),
          ('Vacía', 'a5', '  ', 1, 1);
      `);

      for (const f of rest) await applyMigration(db, f);

      const cats = await db.query<{ name: string }>('SELECT name FROM categories ORDER BY name');
      expect(cats.rows.map(r => r.name)).toEqual(['Granos', 'Lácteos']);

      const prods = await db.query<{ sku: string; category: string | null; linked: boolean }>(
        `SELECT p.sku, p.category, c.name IS NOT NULL AS linked
         FROM products p LEFT JOIN categories c ON c.id = p.category_id ORDER BY p.sku`,
      );
      expect(prods.rows.map(r => [r.sku, r.linked])).toEqual([['a1', true], ['a2', true], ['a3', true], ['a4', false], ['a5', false]]);
      // El texto se conserva tal cual; el trigger solo actúa al cambiar category_id.
      expect(prods.rows[1].category).toBe(' lácteos ');
    });
  });
});
