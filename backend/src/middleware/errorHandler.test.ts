import { describe, it, expect, vi } from 'vitest';
import express from 'express';
import request from 'supertest';
import { errorHandler, notFoundHandler, GENERIC_ERROR_MESSAGE } from './errorHandler';
import { asyncHandler } from './asyncHandler';
import { HttpError } from '../lib/httpError';

/** App mínima con un logger espía en req.log para ver qué se registra. */
const buildApp = (route: express.RequestHandler) => {
  const log = { error: vi.fn(), warn: vi.fn() };
  const app = express();
  app.use((req, _res, next) => {
    Object.assign(req, { log, id: 'req-123' });
    next();
  });
  app.use(express.json());
  app.post('/boom', route);
  app.get('/boom', route);
  app.use(notFoundHandler);
  app.use(errorHandler);
  return { app, log };
};

describe('errorHandler', () => {
  it('responde 500 genérico y deja el detalle solo en el log', async () => {
    const internal = new Error('connection to db-prod-01 refused, password=hunter2');
    const { app, log } = buildApp(asyncHandler(async () => { throw internal; }));

    const res = await request(app).get('/boom');

    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: GENERIC_ERROR_MESSAGE, requestId: 'req-123' });
    expect(JSON.stringify(res.body)).not.toContain('hunter2');
    expect(log.error).toHaveBeenCalledWith({ err: internal }, 'Unhandled error');
  });

  it('trata los errores planos de Supabase como 500 genérico', async () => {
    const { app } = buildApp(asyncHandler(async () => {
      throw { message: 'relation "products" does not exist', code: '42P01' };
    }));

    const res = await request(app).get('/boom');

    expect(res.status).toBe(500);
    expect(res.body.error).toBe(GENERIC_ERROR_MESSAGE);
  });

  it('devuelve el código y mensaje de un HttpError sin exponer el detalle', async () => {
    const { app, log } = buildApp(asyncHandler(async () => {
      throw new HttpError(409, 'Este correo ya está registrado en el sistema.', { code: 'email_exists' });
    }));

    const res = await request(app).get('/boom');

    expect(res.status).toBe(409);
    expect(res.body).toEqual({ error: 'Este correo ya está registrado en el sistema.', requestId: 'req-123' });
    expect(log.warn).toHaveBeenCalled();
    expect(log.error).not.toHaveBeenCalled();
  });

  it('responde 400 si el cuerpo no es JSON válido', async () => {
    const { app } = buildApp((_req, res) => { res.json({ ok: true }); });

    const res = await request(app).post('/boom').set('Content-Type', 'application/json').send('{"a":');

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('El cuerpo de la petición no es JSON válido');
  });

  it('responde 404 en JSON para rutas desconocidas', async () => {
    const { app } = buildApp((_req, res) => { res.json({ ok: true }); });

    const res = await request(app).get('/no-existe');

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Ruta no encontrada' });
  });
});
