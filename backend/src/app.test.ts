import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { createQuery, createSupabaseMock, type QueryResult } from './test/supabaseMock';

const supabase = createSupabaseMock();
vi.mock('./lib/supabase', () => ({ supabase }));

const { createApp } = await import('./app');
const app = createApp();

type Role = 'admin' | 'supervisor' | 'cashier';

const PRODUCT_ID = '11111111-1111-4111-8111-111111111111';

/**
 * Simula un usuario autenticado con su perfil. `tables` permite definir la respuesta
 * de otras tablas; `profiles` siempre devuelve el perfil del usuario.
 */
const authAs = (role: Role = 'cashier', opts: { isActive?: boolean; tables?: Record<string, QueryResult> } = {}) => {
  const id = `${role}-1`;
  supabase.auth.getUser.mockResolvedValue({ data: { user: { id } }, error: null });
  supabase.from.mockImplementation((table: string) => {
    if (table === 'profiles') {
      return createQuery({ data: { id, email: `${role}@market.com`, role, is_active: opts.isActive ?? true }, error: null });
    }
    return createQuery(opts.tables?.[table] ?? { data: null, error: null });
  });
  return id;
};

const BEARER = { Authorization: 'Bearer t' };

describe('app', () => {
  beforeEach(() => {
    supabase.from.mockReset();
    supabase.rpc.mockReset();
    supabase.auth.getUser.mockReset();
    supabase.auth.admin.createUser.mockReset();
    supabase.auth.admin.updateUserById.mockReset();
  });

  describe('GET /health', () => {
    it('responde ok', async () => {
      const res = await request(app).get('/health');
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('ok');
      expect(new Date(res.body.timestamp).toString()).not.toBe('Invalid Date');
    });

    it('devuelve un X-Request-Id generado', async () => {
      const res = await request(app).get('/health');
      expect(res.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
    });

    it('reutiliza el X-Request-Id válido del cliente y descarta uno inválido', async () => {
      const ok = await request(app).get('/health').set('X-Request-Id', 'abc-123');
      expect(ok.headers['x-request-id']).toBe('abc-123');

      const bad = await request(app).get('/health').set('X-Request-Id', 'a b <script>');
      expect(bad.headers['x-request-id']).not.toBe('a b <script>');
    });
  });

  it('ya no expone /api/test-db', async () => {
    const res = await request(app).get('/api/test-db');
    expect(res.status).toBe(404);
  });

  it('no envía la cabecera X-Powered-By', async () => {
    const res = await request(app).get('/health');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  describe('autenticación', () => {
    it('responde 401 sin token', async () => {
      const res = await request(app).post('/api/sales').send({});
      expect(res.status).toBe(401);
      expect(res.body.error).toBe('Falta el token de autorización');
    });

    it('responde 401 con token inválido', async () => {
      supabase.auth.getUser.mockResolvedValue({ data: { user: null }, error: { message: 'jwt expired' } });
      const res = await request(app).post('/api/sales').set(BEARER).send({});
      expect(res.status).toBe(401);
      expect(res.body.error).toBe('Token inválido o expirado');
    });

    it('responde 403 si la cuenta está inactiva', async () => {
      authAs('cashier', { isActive: false });
      const res = await request(app).post('/api/sales').set(BEARER).send({});
      expect(res.status).toBe(403);
      expect(res.body.error).toBe('Cuenta bloqueada o inactiva');
    });

    it('responde 403 si el usuario no tiene perfil', async () => {
      supabase.auth.getUser.mockResolvedValue({ data: { user: { id: 'u1' } }, error: null });
      supabase.from.mockReturnValue(createQuery({ data: null, error: null }));
      const res = await request(app).post('/api/sales').set(BEARER).send({});
      expect(res.status).toBe(403);
      expect(res.body.error).toBe('Perfil de usuario no localizado');
    });
  });

  describe('POST /api/sales', () => {
    const body = {
      items: [{ product_id: PRODUCT_ID, quantity: 2, price: 1.5 }],
      subtotal: 3, tax: 0.45, total: 3.45, payment_method: 'cash',
    };
    /** El producto cuesta 1.50 en la base de datos. */
    const PRICES = { products: { data: [{ id: PRODUCT_ID, price: '1.50' }], error: null } };
    const rpcArgs = () => supabase.rpc.mock.calls[0][1] as Record<string, unknown>;

    it('responde 400 con detalles si el cuerpo es inválido', async () => {
      authAs();
      const res = await request(app).post('/api/sales').set(BEARER).send({ items: [] });
      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Validación de entrada inválida');
      expect(res.body.details).toEqual(expect.arrayContaining([expect.objectContaining({ path: 'items', message: 'El carrito está vacío' })]));
    });

    it('rechaza cantidades no enteras o negativas, ids que no son UUID y métodos de pago desconocidos', async () => {
      authAs();
      const res = await request(app).post('/api/sales').set(BEARER).send({
        items: [{ product_id: 'p1', quantity: 1.5 }, { product_id: PRODUCT_ID, quantity: -1 }],
        payment_method: 'bitcoin',
      });
      expect(res.status).toBe(400);
      expect(res.body.details.map((d: { path: string }) => d.path)).toEqual(
        expect.arrayContaining(['items.0.product_id', 'items.0.quantity', 'items.1.quantity', 'payment_method']),
      );
      expect(supabase.rpc).not.toHaveBeenCalled();
    });

    it('exige nombre y RNC para crédito fiscal', async () => {
      authAs();
      const res = await request(app).post('/api/sales').set(BEARER)
        .send({ items: [{ product_id: PRODUCT_ID, quantity: 1 }], invoice_type: 'fiscal' });
      expect(res.status).toBe(400);
      expect(res.body.details[0]).toMatchObject({ path: 'customer_rnc' });
    });

    it('ignora el precio y los totales del cliente y usa el precio de la base de datos', async () => {
      authAs('cashier', { tables: PRICES });
      supabase.rpc.mockResolvedValue({ data: [{ sale_id: 'sale-1', ncf: 'T-00000001', sequence_number: 1 }], error: null });

      const res = await request(app).post('/api/sales').set(BEARER).send({
        items: [{ product_id: PRODUCT_ID, quantity: 2, price: 0 }],
        subtotal: 0, tax: 0, total: 0, payment_method: 'cash',
      });

      expect(res.status).toBe(201);
      // 2 × 1.50 = 3.00; ITBIS 18 % = 0.54
      expect(rpcArgs()).toMatchObject({
        p_items: [{ product_id: PRODUCT_ID, quantity: 2, unit_price: 1.5, total_price: 3 }],
        p_subtotal: 3,
        p_tax_amount: 0.54,
        p_total_amount: 3.54,
      });
      expect(res.body).toMatchObject({ saleId: 'sale-1', subtotal: 3, tax: 0.54, total: 3.54 });
    });

    it('aplica el ITBIS de cada producto', async () => {
      const EXEMPT_ID = '22222222-2222-4222-8222-222222222222';
      authAs('cashier', { tables: { products: { data: [
        { id: PRODUCT_ID, price: '10.00', tax_rate: '0.1600' },
        { id: EXEMPT_ID, price: '5.00', tax_rate: '0.0000' },
      ], error: null } } });
      supabase.rpc.mockResolvedValue({ data: [{ sale_id: 'sale-3', ncf: 'T-00000001', sequence_number: 1 }], error: null });

      const res = await request(app).post('/api/sales').set(BEARER).send({
        items: [{ product_id: PRODUCT_ID, quantity: 1 }, { product_id: EXEMPT_ID, quantity: 2 }],
      });

      expect(res.status).toBe(201);
      expect(rpcArgs()).toMatchObject({ p_subtotal: 20, p_tax_amount: 1.6, p_total_amount: 21.6 });
    });

    it('devuelve el NCF que asignó la base de datos e ignora el que manda el cliente', async () => {
      authAs('cashier', { tables: PRICES });
      supabase.rpc.mockResolvedValue({ data: [{ sale_id: 'sale-9', ncf: 'B0100000042', sequence_number: 42 }], error: null });

      const res = await request(app).post('/api/sales').set(BEARER).send({
        items: [{ product_id: PRODUCT_ID, quantity: 1 }],
        invoice_type: 'fiscal', customer_name: 'Ferretería Sol', customer_rnc: '101000001',
        ncf: 'B0199999999',
      });

      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({ saleId: 'sale-9', ncf: 'B0100000042', invoiceType: 'fiscal' });
      expect(rpcArgs()).not.toHaveProperty('p_ncf');
      expect(rpcArgs()).toMatchObject({ p_invoice_type: 'fiscal', p_customer_rnc: '101000001' });
    });

    it('responde 409 si se agotaron los comprobantes autorizados', async () => {
      authAs('cashier', { tables: PRICES });
      supabase.rpc.mockResolvedValue({ data: null, error: { code: 'P0001', message: 'Se agotaron los comprobantes autorizados para B01' } });

      const res = await request(app).post('/api/sales').set(BEARER).send({
        items: [{ product_id: PRODUCT_ID, quantity: 1 }],
        invoice_type: 'fiscal', customer_name: 'Sol', customer_rnc: '101',
      });

      expect(res.status).toBe(409);
      expect(res.body.error).toBe('Se agotaron los comprobantes autorizados para B01');
    });

    it('junta las líneas repetidas del mismo producto', async () => {
      authAs('cashier', { tables: PRICES });
      supabase.rpc.mockResolvedValue({ data: [{ sale_id: 'sale-2', ncf: 'T-00000001', sequence_number: 1 }], error: null });

      await request(app).post('/api/sales').set(BEARER).send({
        items: [{ product_id: PRODUCT_ID, quantity: 1 }, { product_id: PRODUCT_ID, quantity: 2 }],
      });

      expect(rpcArgs().p_items).toEqual([{ product_id: PRODUCT_ID, quantity: 3, unit_price: 1.5, total_price: 4.5 }]);
    });

    it('responde 409 si un producto fue dado de baja y no registra la venta', async () => {
      authAs('cashier', { tables: { products: { data: [{ id: PRODUCT_ID, name: 'Leche', price: '1.50', tax_rate: '0.18', is_deleted: true }], error: null } } });

      const res = await request(app).post('/api/sales').set(BEARER).send(body);

      expect(res.status).toBe(409);
      expect(res.body.error).toBe('El producto "Leche" fue dado de baja y no se puede vender.');
      expect(supabase.rpc).not.toHaveBeenCalled();
    });

    it('responde 404 si un producto no existe y no registra la venta', async () => {
      authAs('cashier', { tables: { products: { data: [], error: null } } });

      const res = await request(app).post('/api/sales').set(BEARER).send(body);

      expect(res.status).toBe(404);
      expect(res.body.error).toBe(`Producto no encontrado: ${PRODUCT_ID}`);
      expect(supabase.rpc).not.toHaveBeenCalled();
    });

    it('responde 409 con el mensaje de la función SQL si no hay stock', async () => {
      authAs('cashier', { tables: PRICES });
      supabase.rpc.mockResolvedValue({ data: null, error: { code: 'P0001', message: `Stock insuficiente para ${PRODUCT_ID}` } });

      const res = await request(app).post('/api/sales').set(BEARER).send(body);

      expect(res.status).toBe(409);
      expect(res.body.error).toBe(`Stock insuficiente para ${PRODUCT_ID}`);
    });

    it('responde 500 genérico si falla la base de datos, sin filtrar el mensaje interno', async () => {
      authAs('cashier', { tables: PRICES });
      supabase.rpc.mockResolvedValue({ data: null, error: { code: '42501', message: 'permission denied for table products' } });

      const res = await request(app).post('/api/sales').set(BEARER).send(body);

      expect(res.status).toBe(500);
      expect(res.body.error).toBe('Error interno del servidor');
      expect(res.text).not.toContain('permission denied');
      expect(res.body.requestId).toBe(res.headers['x-request-id']);
    });

    it('registra la venta con el usuario del token y responde 201', async () => {
      const userId = authAs('cashier', { tables: PRICES });
      supabase.rpc.mockResolvedValue({ data: [{ sale_id: 'sale-1', ncf: 'T-00000001', sequence_number: 1 }], error: null });

      const res = await request(app).post('/api/sales').set(BEARER).send(body);

      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({ message: 'Sale completed successfully', saleId: 'sale-1' });
      expect(supabase.rpc).toHaveBeenCalledWith('create_sale', expect.objectContaining({ p_user_id: userId }));
    });
  });

  describe('/api/employees', () => {
    const input = { email: 'ana@market.com', password: 'secreta123', full_name: 'Ana', role: 'cashier', username: 'ana' };

    it('responde 401 sin token', async () => {
      const res = await request(app).post('/api/employees').send(input);
      expect(res.status).toBe(401);
      expect(supabase.auth.admin.createUser).not.toHaveBeenCalled();
    });

    it('responde 403 a un cajero o supervisor', async () => {
      for (const role of ['cashier', 'supervisor'] as const) {
        authAs(role);
        const res = await request(app).post('/api/employees').set(BEARER).send(input);
        expect(res.status).toBe(403);
      }
      expect(supabase.auth.admin.createUser).not.toHaveBeenCalled();
    });

    it('responde 400 con los campos que faltan', async () => {
      authAs('admin');
      const res = await request(app).post('/api/employees').set(BEARER).send({ email: 'ana@market.com' });
      expect(res.status).toBe(400);
      expect(res.body.details.map((d: { path: string }) => d.path)).toEqual(expect.arrayContaining(['password', 'full_name']));
      expect(supabase.auth.admin.createUser).not.toHaveBeenCalled();
    });

    it('rechaza correo inválido, contraseña corta, rol desconocido y usuario con espacios', async () => {
      authAs('admin');
      const res = await request(app).post('/api/employees').set(BEARER)
        .send({ email: 'no-es-correo', password: '123', full_name: 'Ana', role: 'superadmin', username: 'ana perez' });
      expect(res.status).toBe(400);
      expect(res.body.details.map((d: { path: string }) => d.path)).toEqual(
        expect.arrayContaining(['email', 'password', 'role', 'username']),
      );
    });

    it('normaliza correo y usuario, y usa cajero como rol por defecto', async () => {
      authAs('admin');
      supabase.auth.admin.createUser.mockResolvedValue({ data: { user: { id: 'u9', email: 'ana@market.com' } }, error: null });

      const res = await request(app).post('/api/employees').set(BEARER)
        .send({ email: ' Ana@Market.com ', password: 'secreta123', full_name: ' Ana ', username: '  ' });

      expect(res.status).toBe(201);
      expect(supabase.auth.admin.createUser).toHaveBeenCalledWith(expect.objectContaining({ email: 'ana@market.com' }));
      expect(res.body.user).toMatchObject({ full_name: 'Ana', username: null, role: 'cashier' });
    });

    it('PATCH rechaza un id que no es UUID y campos desconocidos', async () => {
      authAs('admin');
      const badId = await request(app).patch('/api/employees/u1').set(BEARER).send({ full_name: 'Ana' });
      expect(badId.status).toBe(400);

      const extra = await request(app).patch(`/api/employees/${PRODUCT_ID}`).set(BEARER).send({ email: 'otro@x.com' });
      expect(extra.status).toBe(400);
    });

    it('responde 409 con mensaje claro si el correo ya existe', async () => {
      authAs('admin');
      supabase.auth.admin.createUser.mockResolvedValue({
        data: { user: null },
        error: { code: 'email_exists', message: 'A user with this email address has already been registered' },
      });

      const res = await request(app).post('/api/employees').set(BEARER).send(input);

      expect(res.status).toBe(409);
      expect(res.body.error).toBe('Este correo ya está registrado en el sistema.');
    });

    it('responde 409 si el nombre de usuario está en uso', async () => {
      authAs('admin');
      supabase.from.mockImplementation((table: string) => table === 'profiles' && supabase.from.mock.calls.length === 1
        ? createQuery({ data: { id: 'admin-1', role: 'admin', is_active: true }, error: null })
        : createQuery({ data: null, error: { code: '23505', message: 'duplicate key value violates unique constraint "profiles_username_key"' } }));

      const res = await request(app).patch(`/api/employees/${PRODUCT_ID}`).set(BEARER)
        .send({ full_name: 'Ana', username: 'ana', role: 'cashier', is_active: true });

      expect(res.status).toBe(409);
      expect(res.body.error).toBe('Este nombre de usuario ya está en uso.');
    });

    it('responde 500 genérico ante errores desconocidos de Auth', async () => {
      authAs('admin');
      supabase.auth.admin.createUser.mockRejectedValue(new Error('fetch failed: ECONNREFUSED 10.0.0.5'));

      const res = await request(app).post('/api/employees').set(BEARER).send(input);

      expect(res.status).toBe(500);
      expect(res.text).not.toContain('ECONNREFUSED');
    });

    it('crea el empleado y responde 201', async () => {
      authAs('admin');
      supabase.auth.admin.createUser.mockResolvedValue({ data: { user: { id: 'u9', email: input.email } }, error: null });

      const res = await request(app).post('/api/employees').set(BEARER).send(input);

      expect(res.status).toBe(201);
      expect(res.body.user).toMatchObject({ id: 'u9', email: input.email, role: 'cashier', username: 'ana' });
    });
  });

  describe('/api/cash', () => {
    it('un cajero puede ver el estado pero no registrar movimientos', async () => {
      authAs('cashier', { tables: { sales: { data: [{ total_amount: '10.50' }, { total_amount: 4 }], error: null } } });

      const status = await request(app).get('/api/cash/status').set(BEARER);
      expect(status.status).toBe(200);
      expect(status.body.total_cash_sales).toBe(14.5);
      expect(status.body.expected_cash_total).toBe(14.5);

      const move = await request(app).post('/api/cash/move').set(BEARER).send({ type: 'expense', amount: 5 });
      expect(move.status).toBe(403);
    });

    it('valida el movimiento', async () => {
      authAs('supervisor');
      const res = await request(app).post('/api/cash/move').set(BEARER).send({ type: 'robo', amount: -1 });
      expect(res.status).toBe(400);
      expect(res.body.details.map((d: { path: string }) => d.path)).toEqual(expect.arrayContaining(['type', 'amount']));
    });

    it('no cierra el turno si no hay caja abierta', async () => {
      authAs('cashier');
      const res = await request(app).post('/api/cash/close-shift').set(BEARER).send({ real_cash_total: 100 });
      expect(res.status).toBe(400);
      expect(res.body.error).toBe('No hay una caja abierta para hoy');
    });
  });

  describe('/api/purchases', () => {
    it('responde 403 a un cajero', async () => {
      authAs('cashier');
      const res = await request(app).get('/api/purchases').set(BEARER);
      expect(res.status).toBe(403);
    });

    it('registra una compra y responde 201', async () => {
      authAs('supervisor');
      supabase.rpc.mockResolvedValue({ data: 'purchase-1', error: null });

      const res = await request(app).post('/api/purchases').set(BEARER).send({
        supplier_name: 'Distribuidora Sol',
        items: [{ product_id: PRODUCT_ID, quantity: 10, unit_cost: 0.8 }],
        total_cost: 8,
      });

      expect(res.status).toBe(201);
      expect(res.body.purchaseId).toBe('purchase-1');
      expect(supabase.rpc).toHaveBeenCalledWith('create_purchase', expect.objectContaining({
        p_items: [expect.objectContaining({ total_cost: 8, new_selling_price: null })],
      }));
    });
  });
});
