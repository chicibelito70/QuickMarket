/**
 * Resuelve la URL base del backend.
 *
 * Usa VITE_API_URL si está definida. Si no, mantiene el comportamiento anterior
 * (mismo host que la app, puerto 3000) para que el escaneo desde el móvil en la
 * red local siga funcionando en desarrollo.
 */
export const resolveApiUrl = (
  envUrl: string | undefined,
  location: Pick<Location, 'protocol' | 'hostname'>,
): string => {
  const trimmed = envUrl?.trim();
  if (trimmed) return trimmed.replace(/\/+$/, '');
  return `${location.protocol}//${location.hostname}:3000`;
};

if (!import.meta.env.VITE_API_URL) {
  console.warn('⚠️ VITE_API_URL no está definida. Se usará el host actual en el puerto 3000.');
}

export const API_URL = resolveApiUrl(import.meta.env.VITE_API_URL, window.location);
