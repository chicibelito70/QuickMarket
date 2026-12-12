import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { createQuery, createSupabaseMock } from './test/supabaseMock';
import { parseOrigins } from './config/security';
import { EnvValidationError, parseEnv } from './config/env';

const supabase = createSupabaseMock();
vi.mock('./lib/supabase', () => ({ supabase }));

const { createApp } = await import('./app');

const ADMIN_ID = '33333333-3333-4333-8333-333333333333';
const OTHER_ID = '44444444-4444-4444-8444-444444444444';
const BEARER = { Authorization: 'Bearer t' };

const authAsAdmin = () => {
  supabase.auth.getUser.mockResolvedValue({ data: { user: { id: ADMIN_ID } }, error: null });
  supabase.from.mockImplementation((table: string) => table === 'profiles'
    ? createQuery({ data: { id: ADMIN_ID, email: 'admin@market.com', role: 'admin', is_active: true }, error: null })
    : createQuery({ data: null, error: null }));
  supabase.auth.admin.updateUserById.mockResolvedValue({ error: null });
};

beforeEach(() => {
  supabase.from.mockReset();
  supabase.auth.getUser.mockReset();
  supabase.auth.admin.updateUserById.mockReset();
});

describe('CORS', () => {
  const app = createApp({ corsOrigins: ['https://pos.quickmarket.do', 'http://localhost:5173'] });

  it('responde con Access-Control-Allow-Origin a un origen permitido', async () => {
    const res = await request(app).get('/health').set('Origin', 'http://localhost:5173');
    expect(res.status).toBe(200);
    expect(res.headers['access-control-allow-origin']).toBe('http://localhost:5173');
  });

  it('rechaza con 403 un origen no permitido', async () => {
    const res = await request(app).get('/health').set('Origin', 'https://evil.example');
    expect(res.status).toBe(403);
    expect(res.body.error).toBe('Origen no permitido: https://evil.example');
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('el preflight de un origen permitido incluye Authorization en las cabeceras', async () => {
    const res = await request(app).options('/api/sales')
      .set('Origin', 'https://pos.quickmarket.do')
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'authorization,content-type');
    expect(res.status).toBe(204);
    expect(res.headers['access-control-allow-headers']).toMatch(/Authorization/);
  });

  it('las peticiones sin Origin (curl, health checks) pasan', async () => {
    expect((await request(app).get('/health')).status).toBe(200);
  });

  it('sin lista de orígenes acepta cualquiera (desarrollo)', async () => {
    const res = await request(createApp({ corsOrigins: [] })).get('/health').set('Origin', 'http://172.16.4.98:5173');
    expect(res.headers['access-control-allow-origin']).toBe('http://172.16.4.98:5173');
  });

  it('parseOrigins limpia espacios y barras finales', () => {
    expect(parseOrigins(' https://a.com/ , http://localhost:5173,, ')).toEqual(['https://a.com', 'http://localhost:5173']);
    expect(parseOrigins(undefined)).toEqual([]);
  });

  it('en producción CORS_ORIGINS es obligatoria', () => {
    const base = { SUPABASE_URL: 'https://abc.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'k' };
    expect(() => parseEnv({ ...base, NODE_ENV: 'production' })).toThrow(EnvValidationError);
    expect(parseEnv({ ...base, NODE_ENV: 'production', CORS_ORIGINS: 'https://a.com' }).CORS_ORIGINS).toBe('https://a.com');
  });
});

describe('cabeceras de seguridad (helmet)', () => {
  it('la CSP bloquea todo contenido y frames, porque es una API JSON', async () => {
    const res = await request(createApp()).get('/health');
    const csp = res.headers['content-security-policy'];
    expect(csp).toContain("default-src 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['referrer-policy']).toBe('no-referrer');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });
});

describe('límite de peticiones', () => {
  it('responde 429 al pasar el límite general de la API', async () => {
    const app = createApp({ rateLimits: { api: 2 } });
    await request(app).get('/api/purchases');
    await request(app).get('/api/purchases');
    const res = await request(app).get('/api/purchases');

    expect(res.status).toBe(429);
    expect(res.body.error).toMatch(/Demasiadas peticiones/);
    expect(res.headers['ratelimit-policy'] ?? res.headers['ratelimit']).toBeDefined();
  });

  it('/health no cuenta para el límite', async () => {
    const app = createApp({ rateLimits: { api: 1 } });
    for (let i = 0; i < 3; i++) expect((await request(app).get('/health')).status).toBe(200);
  });

  it('las escrituras de empleados tienen un límite más estricto', async () => {
    const app = createApp({ rateLimits: { sensitive: 2 } });
    const post = () => request(app).post('/api/employees').send({});
    expect((await post()).status).toBe(401);
    expect((await post()).status).toBe(401);
    const res = await post();
    expect(res.status).toBe(429);
    expect(res.body.error).toMatch(/Demasiados intentos/);
  });
});

describe('un admin no puede bloquearse a sí mismo', () => {
  const app = createApp();

  it('no puede desactivar su propia cuenta', async () => {
    authAsAdmin();
    const res = await request(app).patch(`/api/employees/${ADMIN_ID}`).set(BEARER).send({ is_active: false });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('No puedes desactivar tu propia cuenta.');
  });

  it('no puede quitarse el rol de administrador', async () => {
    authAsAdmin();
    const res = await request(app).patch(`/api/employees/${ADMIN_ID}`).set(BEARER).send({ role: 'cashier' });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('No puedes quitarte el rol de administrador.');
  });

  it('sí puede cambiar su propio nombre', async () => {
    authAsAdmin();
    const res = await request(app).patch(`/api/employees/${ADMIN_ID}`).set(BEARER).send({ full_name: 'Admin Principal', role: 'admin', is_active: true });
    expect(res.status).toBe(200);
  });

  it('sí puede desactivar a otro empleado', async () => {
    authAsAdmin();
    const res = await request(app).patch(`/api/employees/${OTHER_ID}`).set(BEARER).send({ is_active: false });
    expect(res.status).toBe(200);
  });
});
