import { describe, it, expect, beforeEach } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { asRole, createDb, createUser, pgError } from '../test/migrationDb';

let db: PGlite;
let cashier: string;
let supervisor: string;
let leche: string;

const productId = async (sku: string) =>
  (await db.query<{ id: string }>('SELECT id FROM products WHERE sku = $1 AND is_deleted = false', [sku])).rows[0].id;

const sell = (product: string, quantity = 1) => db.query<{ sale_id: string }>(
  `SELECT * FROM create_sale($1, $2::jsonb, 1, 0, 1, 'cash', 'normal', 'x', NULL)`,
  [cashier, JSON.stringify([{ product_id: product, quantity, unit_price: 1, total_price: quantity }])],
);

const softDelete = (id: string, by: string) => asRole(db, 'authenticated', by, () =>
  db.query('UPDATE products SET is_deleted = true WHERE id = $1', [id]));

beforeEach(async () => {
  db = await createDb({ seed: true });
  cashier = await createUser(db, 'cajero@market.com');
  supervisor = await createUser(db, 'super@market.com', 'supervisor');
  leche = await productId('750100');
});

describe('borrado lógico de productos', () => {
  it('un producto vendido se puede dar de baja y la venta lo sigue mostrando', async () => {
    const { rows } = await sell(leche, 2);
    await softDelete(leche, supervisor);

    const product = await db.query<{ is_deleted: boolean; deleted_by: string; deleted_at: string | null }>(
      'SELECT is_deleted, deleted_by, deleted_at FROM products WHERE id = $1', [leche]);
    expect(product.rows[0]).toMatchObject({ is_deleted: true, deleted_by: supervisor });
    expect(product.rows[0].deleted_at).not.toBeNull();

    // Así consulta el reporte: sale_items -> products(name, sku)
    const history = await db.query<{ name: string; quantity: number }>(
      `SELECT p.name, si.quantity FROM sale_items si JOIN products p ON p.id = si.product_id WHERE si.sale_id = $1`,
      [rows[0].sale_id]);
    expect(history.rows).toEqual([{ name: 'Leche Entera 1L', quantity: 2 }]);
  });

  it('restaurar limpia deleted_at y deleted_by', async () => {
    await softDelete(leche, supervisor);
    await db.query('UPDATE products SET is_deleted = false WHERE id = $1', [leche]);
    const { rows } = await db.query('SELECT deleted_at, deleted_by FROM products WHERE id = $1', [leche]);
    expect(rows[0]).toEqual({ deleted_at: null, deleted_by: null });
  });

  it('desde la API no se puede borrar físicamente un producto, ni siquiera un admin', async () => {
    const admin = await createUser(db, 'admin@market.com', 'admin');
    const err = await pgError(asRole(db, 'authenticated', admin, () => db.query('DELETE FROM products WHERE id = $1', [leche])));
    expect(err.code).toBe('42501');
    expect(await db.query('SELECT 1 FROM products WHERE id = $1', [leche]).then(r => r.rows.length)).toBe(1);
  });

  it('un cajero no puede dar de baja productos (RLS)', async () => {
    const result = await softDelete(leche, cashier);
    expect(result.affectedRows ?? 0).toBe(0);
    expect((await db.query<{ is_deleted: boolean }>('SELECT is_deleted FROM products WHERE id = $1', [leche])).rows[0].is_deleted).toBe(false);
  });

  it('no se puede vender ni comprar un producto dado de baja', async () => {
    await softDelete(leche, supervisor);

    const sale = await pgError(sell(leche));
    expect(sale).toMatchObject({ code: 'P0001' });
    expect(sale.message).toMatch(/dado de baja/);

    const purchase = await pgError(db.query(
      `SELECT create_purchase($1, 'Sol', $2::jsonb, 1, NULL)`,
      [supervisor, JSON.stringify([{ product_id: leche, quantity: 1, unit_cost: 1, total_cost: 1 }])]));
    expect(purchase.message).toMatch(/dado de baja/);
  });

  it('el SKU de un producto borrado se puede reutilizar, pero no se repite entre activos', async () => {
    await softDelete(leche, supervisor);
    await db.exec(`INSERT INTO products (name, sku, price, stock) VALUES ('Leche Nueva 1L', '750100', 1.6, 10)`);
    expect(await productId('750100')).not.toBe(leche);

    const dup = await pgError(db.exec(`INSERT INTO products (name, sku, price, stock) VALUES ('Otra', '750100', 1, 1)`));
    expect(dup.code).toBe('23505');
  });

  it('restaurar un producto cuyo SKU ya se reutilizó falla con 23505', async () => {
    await softDelete(leche, supervisor);
    await db.exec(`INSERT INTO products (name, sku, price, stock) VALUES ('Leche Nueva 1L', '750100', 1.6, 10)`);
    const err = await pgError(db.query('UPDATE products SET is_deleted = false WHERE id = $1', [leche]));
    expect(err.code).toBe('23505');
  });
});

describe('índices de búsqueda', () => {
  // Con los 6 productos del seed el planificador no tiene por qué usar índices;
  // se carga un catálogo de tamaño realista y se actualizan las estadísticas.
  beforeEach(async () => {
    await db.exec(`
      INSERT INTO products (name, sku, price, stock)
      SELECT 'Producto ' || md5(g::text), 'SKU-' || g, 1, 10 FROM generate_series(1, 5000) g;
    `);
    // VACUUM no puede ir dentro de un bloque con varias sentencias.
    await db.exec('VACUUM ANALYZE products');
    await db.exec('VACUUM ANALYZE sales');
  });

  const plan = async (sql: string) => {
    await db.exec('SET enable_seqscan = off');
    const { rows } = await db.query<{ 'QUERY PLAN': string }>(`EXPLAIN ${sql}`);
    await db.exec('RESET enable_seqscan');
    return rows.map(r => r['QUERY PLAN']).join('\n');
  };

  it('la búsqueda del POS (nombre o SKU con ILIKE) usa los índices trigram', async () => {
    // Misma consulta que genera searchProducts: .or(name.ilike, sku.ilike).eq(is_deleted, false)
    const p = await plan(`SELECT * FROM products WHERE (name ILIKE '%leche%' OR sku ILIKE '%leche%') AND is_deleted = false`);
    expect(p).toContain('products_name_trgm_idx');
    expect(p).toContain('products_sku_trgm_idx');
  });

  it('la búsqueda exacta por SKU usa el índice único de activos', async () => {
    expect(await plan(`SELECT * FROM products WHERE sku = '750100' AND is_deleted = false`)).toContain('products_sku_active_key');
  });

  it('los reportes por fecha usan el índice de sales.created_at', async () => {
    expect(await plan(`SELECT * FROM sales WHERE created_at >= '2026-11-01' ORDER BY created_at DESC`)).toMatch(/sales_(payment_method_)?created_at_idx/);
  });
});
