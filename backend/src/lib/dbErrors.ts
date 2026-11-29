import { HttpError } from './httpError';

/**
 * Código que usa PostgreSQL para `RAISE EXCEPTION` sin SQLSTATE explícito.
 * Las funciones `create_sale` y `create_purchase` lo usan para errores de negocio
 * ("Stock insuficiente…", "Producto no encontrado…").
 */
const RAISE_EXCEPTION = 'P0001';

/**
 * Convierte los errores de negocio de las funciones SQL en un 409 con su mensaje.
 * Cualquier otro error se devuelve sin cambios (el error handler responde 500 genérico).
 */
export const mapBusinessError = (error: unknown): unknown => {
  if (typeof error !== 'object' || error === null) return error;
  const { code, message } = error as { code?: unknown; message?: unknown };
  if (code === RAISE_EXCEPTION && typeof message === 'string' && message) {
    return new HttpError(409, message, error);
  }
  return error;
};
