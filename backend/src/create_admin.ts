import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'
import * as path from 'path'

dotenv.config({ path: path.join(__dirname, '../.env') })

const supabaseUrl = process.env.SUPABASE_URL
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('Faltan variables de entorno en backend/.env')
  process.exit(1)
}

const supabase = createClient(supabaseUrl, supabaseServiceKey)

async function createAdmin() {
  const email = process.env.SUPABASE_ADMIN_EMAIL || process.env.ADMIN_EMAIL;
  const password = process.env.SUPABASE_ADMIN_PASSWORD || process.env.ADMIN_PASSWORD;
  
  if (!email || !password) {
    console.error('Faltan variables de entorno ADMIN_EMAIL o ADMIN_PASSWORD en backend/.env');
    process.exit(1);
  }

  console.log(`Creando/Actualizando admin: ${email}...`)
  
  // 1. Intentar crear en Auth
  const { data: authUser, error: authError } = await supabase.auth.admin.createUser({
    email,
    password,
    user_metadata: { full_name: 'Administrador Principal', username: 'admin' },
    email_confirm: true
  })

  let userId = authUser?.user?.id;

  if (authError) {
    if (authError.message.toLowerCase().includes('already') || (authError as any).code === 'email_exists') {
      console.log('El usuario ya existe en Auth, recuperando perfiles...');
      const { data: usersData, error: listError } = await supabase.auth.admin.listUsers();
      if (listError) {
        console.error('Error listando usuarios:', listError);
        return;
      }
      const user = usersData.users.find(u => u.email === email);
      if (user) {
        userId = user.id;
        console.log('Actualizando contraseña del usuario existente...');
        const { error: updateError } = await supabase.auth.admin.updateUserById(user.id, {
          password,
          user_metadata: { full_name: 'Administrador Principal', username: 'admin' },
        });
        if (updateError) {
          console.error('Error actualizando contraseña del usuario existente:', updateError);
          return;
        }
      }
    } else {
      console.error('Error en Auth:', authError);
      return;
    }
  }

  if (!userId) {
    console.error('No se pudo determinar el ID del usuario.');
    return;
  }

  // 2. Asegurar el perfil en la tabla profiles
  const { error: profileError } = await supabase
    .from('profiles')
    .upsert({ 
      id: userId,
      email: email,
      full_name: 'Administrador Principal', 
      username: 'admin',
      role: 'master',
      tenant_id: null,
      is_active: true
    });

  if (profileError) {
    console.error('Error al crear perfil:', profileError);
  } else {
    console.log('✅ Usuario administrador listo.');
    console.log('📧 Email:', email);
    console.log('🔑 Password:', password);
  }
}

createAdmin()
