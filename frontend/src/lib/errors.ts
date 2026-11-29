import { isAxiosError } from 'axios';

const hasStringMessage = (value: unknown): value is { message: string } =>
  typeof value === 'object' &&
  value !== null &&
  'message' in value &&
  typeof (value as { message: unknown }).message === 'string' &&
  (value as { message: string }).message !== '';

/**
 * Devuelve un mensaje legible para cualquier error.
 *
 * - Errores de axios: usa `{ message }` o `{ error }` del cuerpo de la respuesta.
 * - Errores de Supabase (PostgrestError, AuthError) y `Error`: usa `message`.
 */
export const getErrorMessage = (error: unknown, fallback = 'Ocurrió un error inesperado'): string => {
  if (isAxiosError(error)) {
    if (!error.response) return 'Error de conexión con el servidor';
    const data = error.response.data as { message?: unknown; error?: unknown } | undefined;
    if (typeof data?.message === 'string' && data.message) return data.message;
    if (typeof data?.error === 'string' && data.error) return data.error;
    return `Error del servidor (${error.response.status})`;
  }
  if (hasStringMessage(error)) return error.message;
  return fallback;
};
