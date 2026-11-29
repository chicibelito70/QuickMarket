import type { ErrorRequestHandler, RequestHandler } from 'express';
import { HttpError } from '../lib/httpError';
import { logger } from '../lib/logger';

export const GENERIC_ERROR_MESSAGE = 'Error interno del servidor';

/** Error que lanza express.json() cuando el cuerpo no es JSON válido. */
const isBodyParseError = (err: unknown): boolean =>
  typeof err === 'object' && err !== null && (err as { type?: unknown }).type === 'entity.parse.failed';

const isPayloadTooLarge = (err: unknown): boolean =>
  typeof err === 'object' && err !== null && (err as { type?: unknown }).type === 'entity.too.large';

/** Responde 404 en JSON para rutas que no existen. */
export const notFoundHandler: RequestHandler = (_req, res) => {
  res.status(404).json({ error: 'Ruta no encontrada' });
};

/**
 * Manejador central de errores.
 * - HttpError: devuelve su código y mensaje.
 * - Cuerpo JSON inválido o demasiado grande: 400 / 413.
 * - Cualquier otro: 500 con mensaje genérico. El detalle (mensaje, stack) solo va al log.
 * La respuesta incluye `requestId` para poder buscar el error en el log.
 */
export const errorHandler: ErrorRequestHandler = (err, req, res, next) => {
  if (res.headersSent) {
    next(err);
    return;
  }

  const log = req.log ?? logger;
  const requestId = req.id !== undefined ? String(req.id) : undefined;

  let status = 500;
  let message = GENERIC_ERROR_MESSAGE;
  let details: unknown;

  if (err instanceof HttpError) {
    status = err.status;
    message = err.message;
    details = err.details;
  } else if (isBodyParseError(err)) {
    status = 400;
    message = 'El cuerpo de la petición no es JSON válido';
  } else if (isPayloadTooLarge(err)) {
    status = 413;
    message = 'El cuerpo de la petición es demasiado grande';
  }

  if (status >= 500) {
    log.error({ err }, 'Unhandled error');
  } else {
    const detail = err instanceof HttpError ? err.detail : undefined;
    log.warn({ status, message, ...(detail ? { detail } : {}) }, 'Request rejected');
  }

  res.status(status).json({
    error: message,
    ...(details !== undefined ? { details } : {}),
    ...(requestId ? { requestId } : {}),
  });
};
