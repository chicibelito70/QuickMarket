/* eslint-disable no-console -- script de línea de comandos */
/**
 * Crea (o actualiza) el usuario administrador inicial.
 * Uso: npm run create-admin
 * Requiere en backend/.env: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY,
 * SUPABASE_ADMIN_EMAIL y SUPABASE_ADMIN_PASSWORD.
 */
import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
import * as path from 'path';

dotenv.config({ path: path.join(__dirname, '../.env') });

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('Faltan variables de entorno en backend/.env');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const isAlreadyRegistered = (error: { message: string; code?: string }) =>
  error.message.toLowerCase().includes('already') || error.code === 'email_exists';

async function createAdmin() {
  const email = process.env.SUPABASE_ADMIN_EMAIL || process.env.ADMIN_EMAIL;
  const password = process.env.SUPABASE_ADMIN_PASSWORD || process.env.ADMIN_PASSWORD;

  if (!email || !password) {
    console.error('Faltan SUPABASE_ADMIN_EMAIL o SUPABASE_ADMIN_PASSWORD en backend/.env');
    process.exit(1);
  }

  console.log(`Creando/Actualizando admin: ${email}...`);

  // 1. Intentar crear en Auth
  const { data: authUser, error: authError } = await supabase.auth.admin.createUser({
    email,
    password,
    user_metadata: { full_name: 'Administrador Principal', username: 'admin' },
    email_confirm: true
  });

  let userId = authUser?.user?.id;

  if (authError) {
    if (!isAlreadyRegistered(authError)) {
      console.error('Error en Auth:', authError.message);
      process.exit(1);
    }
    console.log('El usuario ya existe en Auth, recuperando su id...');
    const { data: usersData, error: listError } = await supabase.auth.admin.listUsers();
    if (listError) {
      console.error('Error listando usuarios:', listError.message);
      process.exit(1);
    }
    userId = usersData.users.find(u => u.email === email)?.id;
  }

  if (!userId) {
    console.error('No se pudo determinar el ID del usuario.');
    process.exit(1);
  }

  // 2. Asegurar el perfil en la tabla profiles
  const { error: profileError } = await supabase
    .from('profiles')
    .upsert({
      id: userId,
      email,
      full_name: 'Administrador Principal',
      username: 'admin',
      role: 'admin',
      is_active: true
    });

  if (profileError) {
    console.error('Error al crear perfil:', profileError.message);
    process.exit(1);
  }

  // No se imprime la contraseña: ya está en el .env y no debe quedar en el historial de la terminal.
  console.log('✅ Usuario administrador listo.');
  console.log('📧 Email:', email);
}

createAdmin();
