import { describe, it, expect, beforeEach } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { asRole, createDb, createUser, pgError } from '../test/migrationDb';

type InvoiceType = 'normal' | 'consumidor' | 'fiscal';
type Line = { product_id: string; quantity: number; unit_price?: number; total_price?: number };

interface SaleRow { sale_id: string; ncf: string; sequence_number: string | number }

let db: PGlite;
let userId: string;
let pan: string;   // stock 8
let leche: string; // stock 45

const productId = async (sku: string) =>
  (await db.query<{ id: string }>('SELECT id FROM products WHERE sku = $1', [sku])).rows[0].id;
const stockOf = async (id: string) =>
  (await db.query<{ stock: number }>('SELECT stock FROM products WHERE id = $1', [id])).rows[0].stock;
const count = async (table: string) =>
  (await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM ${table}`)).rows[0].n;
const nextNumber = async (type: InvoiceType) =>
  Number((await db.query<{ next_number: string }>('SELECT next_number FROM invoice_sequences WHERE invoice_type = $1', [type])).rows[0].next_number);

const sell = async (lines: Line[], type: InvoiceType = 'normal') => {
  const items = lines.map(l => ({ unit_price: 1, total_price: l.quantity, ...l }));
  const { rows } = await db.query<SaleRow>(
    `SELECT * FROM create_sale($1, $2::jsonb, 10, 1.8, 11.8, 'cash', $3, 'Cliente', NULL)`,
    [userId, JSON.stringify(items), type],
  );
  return rows[0];
};

beforeEach(async () => {
  db = await createDb({ seed: true });
  userId = await createUser(db, 'cajero@market.com');
  pan = await productId('750200');
  leche = await productId('750100');
});

describe('create_sale: NCF consecutivo asignado por el servidor', () => {
  it('numera cada tipo de comprobante por separado y sin saltos', async () => {
    expect((await sell([{ product_id: leche, quantity: 1 }], 'normal')).ncf).toBe('T-00000001');
    expect((await sell([{ product_id: leche, quantity: 1 }], 'normal')).ncf).toBe('T-00000002');
    expect((await sell([{ product_id: leche, quantity: 1 }], 'fiscal')).ncf).toBe('B0100000001');
    expect((await sell([{ product_id: leche, quantity: 1 }], 'consumidor')).ncf).toBe('B0200000001');
    expect((await sell([{ product_id: leche, quantity: 1 }], 'fiscal')).ncf).toBe('B0100000002');
  });

  it('el NCF de la serie B tiene 11 caracteres (formato DGII)', async () => {
    expect((await sell([{ product_id: leche, quantity: 1 }], 'fiscal')).ncf).toMatch(/^B01\d{8}$/);
  });

  it('guarda el NCF, el tipo y el número en la venta', async () => {
    const sale = await sell([{ product_id: leche, quantity: 1 }], 'consumidor');
    const { rows } = await db.query<{ ncf: string; invoice_type: string; sequence_code: string; sequence_number: string }>(
      'SELECT ncf, invoice_type, sequence_code, sequence_number FROM sales WHERE id = $1', [sale.sale_id]);
    expect(rows[0]).toMatchObject({ ncf: 'B0200000001', invoice_type: 'consumidor', sequence_code: 'B02' });
    expect(Number(rows[0].sequence_number)).toBe(1);
  });

  it('una venta fallida no consume número ni deja nada registrado', async () => {
    await sell([{ product_id: pan, quantity: 1 }]); // T-00000001
    const before = { sales: await count('sales'), items: await count('sale_items'), stock: await stockOf(pan) };

    const err = await pgError(sell([{ product_id: leche, quantity: 1 }, { product_id: pan, quantity: 99 }]));

    expect(err).toMatchObject({ code: 'P0001' });
    expect(err.message).toMatch(/Stock insuficiente/);
    expect(await nextNumber('normal')).toBe(2);
    expect({ sales: await count('sales'), items: await count('sale_items'), stock: await stockOf(pan) }).toEqual(before);
    expect(await stockOf(leche)).toBe(45); // la primera línea tampoco descontó
    expect((await sell([{ product_id: pan, quantity: 1 }])).ncf).toBe('T-00000002');
  });

  it('no se puede repetir un número aunque se edite la secuencia hacia atrás', async () => {
    await sell([{ product_id: leche, quantity: 1 }]);
    await db.exec(`UPDATE invoice_sequences SET next_number = 1 WHERE code = 'T'`);
    const err = await pgError(sell([{ product_id: leche, quantity: 1 }]));
    expect(err.code).toBe('23505');
  });
});

describe('create_sale: límites de la autorización DGII', () => {
  it('falla cuando se agotan los comprobantes autorizados', async () => {
    await db.exec(`UPDATE invoice_sequences SET max_number = 1 WHERE code = 'B01'`);
    await sell([{ product_id: leche, quantity: 1 }], 'fiscal');
    const err = await pgError(sell([{ product_id: leche, quantity: 1 }], 'fiscal'));
    expect(err).toMatchObject({ code: 'P0001' });
    expect(err.message).toMatch(/Se agotaron los comprobantes autorizados para B01/);
  });

  it('falla si la autorización venció o la secuencia está desactivada', async () => {
    await db.exec(`UPDATE invoice_sequences SET valid_until = current_date - 1 WHERE code = 'B02'`);
    expect((await pgError(sell([{ product_id: leche, quantity: 1 }], 'consumidor'))).message).toMatch(/venció/);

    await db.exec(`UPDATE invoice_sequences SET is_active = false WHERE code = 'T'`);
    expect((await pgError(sell([{ product_id: leche, quantity: 1 }], 'normal'))).message).toMatch(/desactivada/);
  });
});

describe('create_sale: stock', () => {
  it('suma las líneas repetidas del mismo producto antes de validar el stock', async () => {
    // 5 + 5 = 10 > 8 disponibles: debe fallar aunque cada línea por separado cabría.
    const err = await pgError(sell([{ product_id: pan, quantity: 5 }, { product_id: pan, quantity: 5 }]));
    expect(err.message).toMatch(/Stock insuficiente/);
    expect(await stockOf(pan)).toBe(8);
  });

  it('descuenta el stock de cada producto', async () => {
    await sell([{ product_id: pan, quantity: 3 }, { product_id: leche, quantity: 2 }, { product_id: pan, quantity: 1 }]);
    expect(await stockOf(pan)).toBe(4);
    expect(await stockOf(leche)).toBe(43);
    expect(await count('sale_items')).toBe(3);
  });

  it('vende exactamente el último artículo y rechaza el siguiente', async () => {
    await sell([{ product_id: pan, quantity: 8 }]);
    expect(await stockOf(pan)).toBe(0);
    expect((await pgError(sell([{ product_id: pan, quantity: 1 }]))).message).toMatch(/Stock insuficiente/);
  });

  it('rechaza una venta vacía o con cantidades no positivas', async () => {
    expect((await pgError(sell([]))).message).toMatch(/no tiene productos/);
    expect((await pgError(sell([{ product_id: pan, quantity: 0 }]))).message).toMatch(/Cantidad inválida/);
  });
});

describe('permisos', () => {
  const callAs = (role: 'anon' | 'authenticated', uid: string | null) =>
    asRole(db, role, uid, () => db.query(
      `SELECT * FROM create_sale($1, $2::jsonb, 0, 0, 0, 'cash', 'normal', 'x', NULL)`,
      [uid, JSON.stringify([{ product_id: pan, quantity: 1, unit_price: 0, total_price: 0 }])],
    ));

  it('anon y authenticated no pueden ejecutar create_sale ni create_purchase', async () => {
    expect((await pgError(callAs('anon', null))).code).toBe('42501');
    expect((await pgError(callAs('authenticated', userId))).code).toBe('42501');

    const purchase = asRole(db, 'authenticated', userId, () =>
      db.query(`SELECT create_purchase($1, 'x', '[]'::jsonb, 0, NULL)`, [userId]));
    expect((await pgError(purchase)).code).toBe('42501');
    expect(await stockOf(pan)).toBe(8);
  });

  it('service_role (el backend) sí puede', async () => {
    const { rows } = await asRole(db, 'service_role', null, () => db.query<SaleRow>(
      `SELECT * FROM create_sale($1, $2::jsonb, 2.1, 0.38, 2.48, 'cash', 'normal', 'x', NULL)`,
      [userId, JSON.stringify([{ product_id: pan, quantity: 1, unit_price: 2.1, total_price: 2.1 }])],
    ));
    expect(rows[0].ncf).toBe('T-00000001');
  });

  it('un usuario autenticado ya no puede insertar ventas directamente', async () => {
    const insert = asRole(db, 'authenticated', userId, () =>
      db.query(`INSERT INTO sales (user_id, total_amount) VALUES ($1, 0)`, [userId]));
    expect((await pgError(insert)).code).toBe('42501');
  });

  it('solo un admin activo puede modificar las secuencias', async () => {
    const adminId = await createUser(db, 'admin@market.com', 'admin');
    const update = (uid: string) => asRole(db, 'authenticated', uid, () =>
      db.query<{ code: string }>(`UPDATE invoice_sequences SET max_number = 500 WHERE code = 'B01' RETURNING code`));

    expect((await update(userId)).rows).toHaveLength(0); // RLS: el cajero no ve filas que actualizar
    expect((await update(adminId)).rows).toEqual([{ code: 'B01' }]);
  });
});
