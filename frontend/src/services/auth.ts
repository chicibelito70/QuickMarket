import { supabase } from '../lib/supabase';

/** Busca el correo de un usuario por su nombre de usuario. Devuelve null si no existe. */
export const findEmailByUsername = async (username: string): Promise<string | null> => {
  const clean = username.trim();
  if (!clean) return null;
  const { data, error } = await supabase
    .from('profiles')
    .select('email')
    .eq('username', clean)
    .maybeSingle();
  if (error) throw error;
  return (data as { email: string } | null)?.email ?? null;
};
