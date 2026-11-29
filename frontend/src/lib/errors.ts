import { isAxiosError } from 'axios';

const hasStringMessage = (value: unknown): value is { message: string } =>
  typeof value === 'object' &&
  value !== null &&
  'message' in value &&
  typeof (value as { message: unknown }).message === 'string' &&
  (value as { message: string }).message !== '';

/** Nombres legibles de los campos que valida el backend. */
const FIELD_LABELS: Record<string, string> = {
  email: 'correo',
  password: 'contraseña',
  full_name: 'nombre',
  username: 'usuario',
  role: 'rol',
  customer_rnc: 'RNC',
  customer_name: 'cliente',
  payment_method: 'método de pago',
  items: 'productos',
  amount: 'monto',
};

/**
 * Agrega el primer detalle de validación del backend (`details: [{ path, message }]`),
 * por ejemplo: "Validación de entrada inválida: contraseña: debe tener al menos 8 caracteres".
 */
const withFirstDetail = (message: string, details: unknown): string => {
  if (!Array.isArray(details) || details.length === 0) return message;
  const first = details[0] as { path?: unknown; message?: unknown };
  if (typeof first?.message !== 'string') return message;
  const path = typeof first.path === 'string' ? first.path : '';
  const field = FIELD_LABELS[path.split('.')[0]] ?? path;
  return `${message}: ${field ? `${field}: ` : ''}${first.message}`;
};

/**
 * Devuelve un mensaje legible para cualquier error.
 *
 * - Errores de axios: usa `{ message }` o `{ error }` del cuerpo de la respuesta.
 * - Errores de Supabase (PostgrestError, AuthError) y `Error`: usa `message`.
 */
export const getErrorMessage = (error: unknown, fallback = 'Ocurrió un error inesperado'): string => {
  if (isAxiosError(error)) {
    if (!error.response) return 'Error de conexión con el servidor';
    const data = error.response.data as { message?: unknown; error?: unknown; details?: unknown } | undefined;
    if (typeof data?.message === 'string' && data.message) return data.message;
    if (typeof data?.error === 'string' && data.error) return withFirstDetail(data.error, data.details);
    return `Error del servidor (${error.response.status})`;
  }
  if (hasStringMessage(error)) return error.message;
  return fallback;
};
