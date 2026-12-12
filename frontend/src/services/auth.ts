import { supabase } from '../lib/supabase';

/**
 * Busca el correo de un usuario activo por su nombre de usuario. Devuelve null si no existe.
 *
 * Usa la función `email_for_username`: el login ocurre antes de tener sesión (como `anon`)
 * y la tabla `profiles` ya no se puede leer sin sesión.
 */
export const findEmailByUsername = async (username: string): Promise<string | null> => {
  const clean = username.trim();
  if (!clean) return null;
  const { data, error } = await supabase.rpc('email_for_username', { p_username: clean });
  if (error) throw error;
  return typeof data === 'string' && data ? data : null;
};
