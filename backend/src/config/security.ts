import type { CorsOptions } from 'cors';
import { forbidden } from '../lib/httpError';

/** Convierte "https://a.com, http://localhost:5173/" en orígenes normalizados (sin barra final). */
export const parseOrigins = (raw: string | undefined): string[] =>
  (raw ?? '')
    .split(',')
    .map(o => o.trim().replace(/\/+$/, ''))
    .filter(Boolean);

/**
 * Opciones de CORS.
 * - Con lista: solo esos orígenes. Un origen no permitido recibe 403.
 * - Sin lista (solo desarrollo): cualquier origen, para poder abrir el POS desde el celular en la red local.
 * Las peticiones sin cabecera Origin (curl, health checks, servidor a servidor) siempre pasan:
 * CORS es una protección del navegador, no autenticación.
 */
export const buildCorsOptions = (origins: string[]): CorsOptions => ({
  origin: (origin, callback) => {
    if (!origin || origins.length === 0 || origins.includes(origin)) {
      callback(null, true);
      return;
    }
    callback(forbidden(`Origen no permitido: ${origin}`));
  },
  credentials: false,
  methods: ['GET', 'POST', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Authorization', 'Content-Type', 'X-Request-Id', 'Cache-Control'],
  exposedHeaders: ['X-Request-Id', 'RateLimit-Limit', 'RateLimit-Remaining', 'RateLimit-Reset'],
  maxAge: 600,
});

/** Límites de peticiones por IP en una ventana de `windowMs`. */
export interface RateLimits {
  windowMs: number;
  /** Todas las rutas /api. */
  api: number;
  /** Escrituras sensibles: crear y editar empleados. */
  sensitive: number;
}

export const DEFAULT_RATE_LIMITS: RateLimits = {
  windowMs: 15 * 60 * 1000,
  api: 600,
  sensitive: 30,
};
