/* eslint-disable no-console -- script de línea de comandos */
/**
 * Lista los perfiles de la base de datos (id, correo, rol, estado).
 * Uso: npm run list-profiles
 */
import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
import * as path from 'path';

dotenv.config({ path: path.join(__dirname, '../.env') });

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('Faltan SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en backend/.env');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function listAllProfiles() {
  const { data: profiles, error } = await supabase.from('profiles').select('*');

  if (error) {
    console.error('Error al leer los perfiles:', error.message);
    process.exit(1);
  }

  console.log('--- Perfiles en la base de datos ---');
  profiles.forEach(p => {
    console.log(`ID: ${p.id} | Email: ${p.email} | Rol: ${p.role} | Activo: ${p.is_active}`);
  });
  console.log('------------------------------------');
}

listAllProfiles();
