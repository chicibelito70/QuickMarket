import { describe, it, expect, beforeAll } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { asRole, createDb, createUser, pgError } from '../test/migrationDb';

/**
 * Pruebas de RLS: cada consulta se ejecuta como lo haría PostgREST con el JWT
 * de ese usuario (rol `authenticated` y claim `sub`), o como `anon` sin sesión.
 */
let db: PGlite;
let admin: string;
let supervisor: string;
let cashier: string;
let otherCashier: string;
let inactive: string;
let productId: string;

type Who = 'anon' | string;

const as = <T>(who: Who, fn: () => Promise<T>) =>
  who === 'anon' ? asRole(db, 'anon', null, fn) : asRole(db, 'authenticated', who, fn);

const rows = async (who: Who, sql: string, params: unknown[] = []) =>
  (await as(who, () => db.query<Record<string, unknown>>(sql, params))).rows;

const countAs = async (who: Who, table: string) =>
  Number((await rows(who, `SELECT count(*)::int AS n FROM ${table}`))[0].n);

const failsWith = async (who: Who, sql: string, params: unknown[] = []) =>
  (await pgError(as(who, () => db.query(sql, params)))).code;

const roleOf = async (id: string) =>
  (await db.query<{ role: string }>('SELECT role FROM profiles WHERE id = $1', [id])).rows[0].role;

beforeAll(async () => {
  db = await createDb({ seed: true });
  admin = await createUser(db, 'admin@market.com', 'admin');
  supervisor = await createUser(db, 'super@market.com', 'supervisor');
  cashier = await createUser(db, 'cajero@market.com');
  otherCashier = await createUser(db, 'cajero2@market.com');
  inactive = await createUser(db, 'bloqueado@market.com');
  await db.query('UPDATE profiles SET is_active = false WHERE id = $1', [inactive]);
  await db.query(`UPDATE profiles SET username = 'cajero' WHERE id = $1`, [cashier]);
  await db.query(`UPDATE profiles SET username = 'bloqueado' WHERE id = $1`, [inactive]);
  productId = (await db.query<{ id: string }>(`SELECT id FROM products WHERE sku = '750100'`)).rows[0].id;

  // Datos de ventas, compras y caja (los crea el backend con service_role).
  await db.query(`SELECT * FROM create_sale($1, $2::jsonb, 1.5, 0.27, 1.77, 'cash', 'normal', 'x', NULL)`,
    [cashier, JSON.stringify([{ product_id: productId, quantity: 1, unit_price: 1.5, total_price: 1.5 }])]);
  await db.query(`SELECT create_purchase($1, 'Sol', $2::jsonb, 1, NULL)`,
    [supervisor, JSON.stringify([{ product_id: productId, quantity: 1, unit_cost: 1, total_cost: 1 }])]);
  await db.exec('INSERT INTO cash_control (date) VALUES (current_date)');
});

describe('perfiles: escalada de privilegios', () => {
  it('un cajero no puede hacerse admin ni cambiar su estado o correo', async () => {
    expect(await failsWith(cashier, `UPDATE profiles SET role = 'admin' WHERE id = $1`, [cashier])).toBe('42501');
    expect(await failsWith(cashier, 'UPDATE profiles SET is_active = false WHERE id = $1', [cashier])).toBe('42501');
    expect(await failsWith(cashier, `UPDATE profiles SET email = 'x@x.com' WHERE id = $1`, [cashier])).toBe('42501');
    expect(await roleOf(cashier)).toBe('cashier');
  });

  it('ni siquiera un admin cambia roles desde la API (lo hace el backend)', async () => {
    // Sobre otro perfil, RLS no deja tocar la fila: 0 filas afectadas.
    expect(await rows(admin, `UPDATE profiles SET role = 'admin' WHERE id = $1 RETURNING id`, [cashier])).toHaveLength(0);
    // Sobre el propio, el trigger lo rechaza.
    expect(await failsWith(admin, `UPDATE profiles SET role = 'cashier' WHERE id = $1`, [admin])).toBe('42501');
    expect(await roleOf(cashier)).toBe('cashier');
    expect(await roleOf(admin)).toBe('admin');
  });

  it('una cuenta inactiva no puede reactivarse ni editar su perfil', async () => {
    expect(await rows(inactive, 'UPDATE profiles SET is_active = true WHERE id = $1 RETURNING id', [inactive])).toHaveLength(0);
    expect(await rows(inactive, `UPDATE profiles SET full_name = 'x' WHERE id = $1 RETURNING id`, [inactive])).toHaveLength(0);
    const { is_active } = (await db.query<{ is_active: boolean }>('SELECT is_active FROM profiles WHERE id = $1', [inactive])).rows[0];
    expect(is_active).toBe(false);
  });

  it('cada usuario puede cambiar su nombre, pero no el de otro', async () => {
    expect(await rows(cashier, `UPDATE profiles SET full_name = 'Cajero Uno' WHERE id = $1 RETURNING id`, [cashier])).toHaveLength(1);
    expect(await rows(cashier, `UPDATE profiles SET full_name = 'Hackeado' WHERE id = $1 RETURNING id`, [otherCashier])).toHaveLength(0);
  });

  it('nadie crea ni borra perfiles desde la API', async () => {
    expect(await failsWith(admin, `INSERT INTO profiles (id, email) VALUES (gen_random_uuid(), 'x@x.com')`)).toBe('42501');
    expect(await failsWith(admin, 'DELETE FROM profiles WHERE id = $1', [otherCashier])).toBe('42501');
  });

  it('el backend (service_role) sí cambia roles y estados', async () => {
    await asRole(db, 'service_role', null, () => db.query(`UPDATE profiles SET role = 'supervisor' WHERE id = $1`, [otherCashier]));
    expect(await roleOf(otherCashier)).toBe('supervisor');
    await db.query(`UPDATE profiles SET role = 'cashier' WHERE id = $1`, [otherCashier]);
  });
});

describe('perfiles: lectura', () => {
  it('un cajero solo ve su propio perfil', async () => {
    expect((await rows(cashier, 'SELECT id FROM profiles')).map(r => r.id)).toEqual([cashier]);
  });

  it('admin y supervisor ven todos los perfiles', async () => {
    expect(await countAs(admin, 'profiles')).toBe(5);
    expect(await countAs(supervisor, 'profiles')).toBe(5);
  });

  it('anon no ve ningún perfil', async () => {
    expect(await failsWith('anon', 'SELECT * FROM profiles')).toBe('42501');
  });
});

describe('login por nombre de usuario', () => {
  it('anon obtiene el correo de un usuario activo, sin importar mayúsculas ni espacios', async () => {
    expect((await rows('anon', 'SELECT email_for_username($1) AS email', ['  Cajero ']))[0].email).toBe('cajero@market.com');
  });

  it('no devuelve nada para usuarios inactivos o inexistentes', async () => {
    expect((await rows('anon', 'SELECT email_for_username($1) AS email', ['bloqueado']))[0].email).toBeNull();
    expect((await rows('anon', 'SELECT email_for_username($1) AS email', ['nadie']))[0].email).toBeNull();
  });
});

describe('cuentas inactivas', () => {
  it('no leen productos, categorías ni secuencias', async () => {
    expect(await countAs(inactive, 'products')).toBe(0);
    expect(await countAs(inactive, 'categories')).toBe(0);
    expect(await countAs(inactive, 'invoice_sequences')).toBe(0);
  });

  it('las mismas consultas sí devuelven datos a un cajero activo', async () => {
    expect(await countAs(cashier, 'products')).toBe(6);
    expect(await countAs(cashier, 'categories')).toBe(6);
  });

  it('un supervisor bloqueado pierde sus permisos de escritura', async () => {
    const blocked = await createUser(db, 'super2@market.com', 'supervisor');
    await db.query('UPDATE profiles SET is_active = false WHERE id = $1', [blocked]);
    expect(await rows(blocked, 'UPDATE products SET price = 0 WHERE id = $1 RETURNING id', [productId])).toHaveLength(0);
  });
});

describe('catálogo', () => {
  it('un cajero no crea, edita ni borra productos o categorías', async () => {
    expect(await failsWith(cashier, `INSERT INTO products (name, sku) VALUES ('X', 'nuevo-1')`)).toBe('42501');
    expect(await rows(cashier, 'UPDATE products SET price = 0 WHERE id = $1 RETURNING id', [productId])).toHaveLength(0);
    expect(await failsWith(cashier, `INSERT INTO categories (name) VALUES ('Hack')`)).toBe('42501');
    expect(await rows(cashier, 'DELETE FROM categories RETURNING id')).toHaveLength(0);
  });

  it('un supervisor sí gestiona productos y categorías', async () => {
    expect(await rows(supervisor, `INSERT INTO products (name, sku) VALUES ('Nuevo', 'nuevo-2') RETURNING id`)).toHaveLength(1);
    expect(await rows(supervisor, 'UPDATE products SET min_stock = 5 WHERE id = $1 RETURNING id', [productId])).toHaveLength(1);
    expect(await rows(supervisor, `INSERT INTO categories (name) VALUES ('Snacks') RETURNING id`)).toHaveLength(1);
  });
});

describe('ventas, compras y caja', () => {
  it('un cajero no lee ventas, compras ni caja', async () => {
    for (const table of ['sales', 'sale_items', 'purchases', 'purchase_items', 'cash_control', 'cash_movements']) {
      expect(await countAs(cashier, table), table).toBe(0);
    }
  });

  it('admin y supervisor sí las leen', async () => {
    for (const who of [admin, supervisor]) {
      expect(await countAs(who, 'sales')).toBe(1);
      expect(await countAs(who, 'purchases')).toBe(1);
      expect(await countAs(who, 'cash_control')).toBe(1);
    }
  });

  it('nadie escribe directamente en ventas, compras ni caja (solo el backend)', async () => {
    const writes = [
      `INSERT INTO sales (user_id, total_amount) VALUES ('${cashier}', 0)`,
      'UPDATE sales SET total_amount = 0',
      'DELETE FROM sale_items',
      `INSERT INTO purchases (supplier_name, total_cost) VALUES ('x', 0)`,
      `INSERT INTO cash_movements (cash_control_id, type, amount) SELECT id, 'income', 1000 FROM cash_control`,
      'UPDATE cash_control SET opening_balance = 99999',
    ];
    for (const sql of writes) expect(await failsWith(supervisor, sql), sql).toBe('42501');
  });

  it('anon no lee ninguna tabla de negocio', async () => {
    for (const table of ['products', 'categories', 'sales', 'purchases', 'cash_control', 'invoice_sequences']) {
      expect(await failsWith('anon', `SELECT 1 FROM ${table}`), table).toBe('42501');
    }
  });
});

describe('secuencias de comprobantes', () => {
  it('solo un admin activo las modifica; nadie las crea ni borra desde la API', async () => {
    expect(await rows(supervisor, `UPDATE invoice_sequences SET max_number = 9 WHERE code = 'B01' RETURNING code`)).toHaveLength(0);
    expect(await rows(admin, `UPDATE invoice_sequences SET max_number = 500 WHERE code = 'B01' RETURNING code`)).toHaveLength(1);
    expect(await failsWith(admin, `DELETE FROM invoice_sequences WHERE code = 'T'`)).toBe('42501');
  });
});
