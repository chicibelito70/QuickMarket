import { createClient } from '@supabase/supabase-js';
import { getEnv } from '../config/env';

const env = getEnv();

/** Cliente con la service role key. Solo se usa en el servidor; nunca se expone al navegador. */
export const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});
