import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { createQuery, createSupabaseMock } from './test/supabaseMock';

const supabase = createSupabaseMock();
vi.mock('./lib/supabase', () => ({ supabase }));

const { createApp } = await import('./app');
const app = createApp();

const authAs = (id = 'user-1') =>
  supabase.auth.getUser.mockResolvedValue({ data: { user: { id } }, error: null });

describe('app', () => {
  beforeEach(() => {
    supabase.from.mockReset();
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

  describe('POST /api/sales', () => {
    const body = { items: [{ product_id: 'p1', quantity: 2, price: 1.5 }], subtotal: 3, tax: 0.45, total: 3.45, payment_method: 'cash' };

    it('responde 401 sin token', async () => {
      const res = await request(app).post('/api/sales').send(body);
      expect(res.status).toBe(401);
      expect(res.body.error).toBe('Falta el token de autorización');
    });

    it('responde 401 con token inválido', async () => {
      supabase.auth.getUser.mockResolvedValue({ data: { user: null }, error: { message: 'jwt expired' } });
      const res = await request(app).post('/api/sales').set('Authorization', 'Bearer x').send(body);
      expect(res.status).toBe(401);
      expect(res.body.error).toBe('Token inválido o expirado');
    });

    it('responde 400 con el carrito vacío', async () => {
      authAs();
      const res = await request(app).post('/api/sales').set('Authorization', 'Bearer t').send({ items: [] });
      expect(res.status).toBe(400);
      expect(res.body.error).toBe('El carrito está vacío');
    });

    it('responde 400 si no hay stock suficiente', async () => {
      authAs();
      supabase.from.mockReturnValue(createQuery({ data: { name: 'Leche', stock: 1 }, error: null }));

      const res = await request(app).post('/api/sales').set('Authorization', 'Bearer t').send(body);

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Stock insuficiente para: Leche. Disponible: 1');
    });

    it('responde 500 genérico si falla la base de datos, sin filtrar el mensaje interno', async () => {
      authAs();
      supabase.from.mockReturnValue(createQuery({ data: null, error: { message: 'permission denied for table products' } }));

      const res = await request(app).post('/api/sales').set('Authorization', 'Bearer t').send(body);

      expect(res.status).toBe(500);
      expect(res.body.error).toBe('Error interno del servidor');
      expect(res.text).not.toContain('permission denied');
      expect(res.body.requestId).toBe(res.headers['x-request-id']);
    });

    it('registra la venta y responde 201', async () => {
      authAs('cajero-1');
      supabase.from.mockImplementation((table: string) => {
        if (table === 'products') return createQuery({ data: { name: 'Leche', stock: 10 }, error: null });
        if (table === 'sales') return createQuery({ data: { id: 'sale-1' }, error: null });
        return createQuery({ data: null, error: null });
      });

      const res = await request(app).post('/api/sales').set('Authorization', 'Bearer t').send(body);

      expect(res.status).toBe(201);
      expect(res.body).toEqual({ message: 'Sale completed successfully', saleId: 'sale-1' });
    });
  });

  describe('/api/employees', () => {
    const input = { email: 'ana@market.com', password: 'secreta123', full_name: 'Ana', role: 'cashier', username: 'ana' };

    it('responde 400 si faltan campos', async () => {
      const res = await request(app).post('/api/employees').send({ email: 'ana@market.com' });
      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/Faltan campos obligatorios/);
    });

    it('responde 409 con mensaje claro si el correo ya existe', async () => {
      supabase.auth.admin.createUser.mockResolvedValue({
        data: { user: null },
        error: { code: 'email_exists', message: 'A user with this email address has already been registered' },
      });

      const res = await request(app).post('/api/employees').send(input);

      expect(res.status).toBe(409);
      expect(res.body.error).toBe('Este correo ya está registrado en el sistema.');
    });

    it('responde 409 si el nombre de usuario está en uso', async () => {
      supabase.from.mockReturnValue(createQuery({
        data: null,
        error: { code: '23505', message: 'duplicate key value violates unique constraint "profiles_username_key"' },
      }));

      const res = await request(app).patch('/api/employees/u1').send({ full_name: 'Ana', username: 'ana', role: 'cashier', is_active: true });

      expect(res.status).toBe(409);
      expect(res.body.error).toBe('Este nombre de usuario ya está en uso.');
    });

    it('responde 500 genérico ante errores desconocidos de Auth', async () => {
      supabase.auth.admin.createUser.mockRejectedValue(new Error('fetch failed: ECONNREFUSED 10.0.0.5'));

      const res = await request(app).post('/api/employees').send(input);

      expect(res.status).toBe(500);
      expect(res.text).not.toContain('ECONNREFUSED');
    });

    it('crea el empleado y responde 201', async () => {
      supabase.auth.admin.createUser.mockResolvedValue({ data: { user: { id: 'u9', email: input.email } }, error: null });
      supabase.from.mockReturnValue(createQuery({ data: null, error: null }));

      const res = await request(app).post('/api/employees').send(input);

      expect(res.status).toBe(201);
      expect(res.body.user).toMatchObject({ id: 'u9', email: input.email, role: 'cashier', username: 'ana' });
    });
  });
});
