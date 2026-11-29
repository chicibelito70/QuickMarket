import type { Request, Response } from 'express';
import { supabase } from '../lib/supabase';
import { badRequest, conflict, HttpError } from '../lib/httpError';

const toUsername = (value: unknown): string | null =>
  typeof value === 'string' && value.trim() !== '' ? value.trim() : null;

const errorText = (error: unknown): string => {
  if (typeof error !== 'object' || error === null) return '';
  const { message, code } = error as { message?: unknown; code?: unknown };
  return `${typeof code === 'string' ? code : ''} ${typeof message === 'string' ? message : ''}`;
};

/**
 * Convierte los errores conocidos de Supabase en respuestas claras (409).
 * Cualquier otro error se relanza y el error handler responde 500 genérico.
 */
const mapEmployeeError = (error: unknown): unknown => {
  const text = errorText(error);
  if (text.includes('email_exists') || text.includes('already been registered')) {
    return conflict('Este correo ya está registrado en el sistema.', error);
  }
  if (text.includes('profiles_username_key')) {
    return conflict('Este nombre de usuario ya está en uso.', error);
  }
  if (text.includes('weak_password') || /password should be/i.test(text)) {
    return new HttpError(400, 'La contraseña no cumple los requisitos mínimos.', error);
  }
  return error;
};

export const createEmployee = async (req: Request, res: Response) => {
  const { email, password, full_name, role } = req.body ?? {};
  const username = toUsername(req.body?.username);

  if (!email || !password || !full_name) {
    throw badRequest('Faltan campos obligatorios (email, password, nombre).');
  }

  try {
    // 1. Crear el usuario en Supabase Auth (service role)
    const { data: authUser, error: authError } = await supabase.auth.admin.createUser({
      email,
      password,
      user_metadata: { full_name, username },
      email_confirm: true // Confirmado para que pueda entrar de inmediato
    });

    if (authError) throw authError;
    if (!authUser.user) throw new Error('No se pudo crear el usuario en Auth.');

    // 2. Completar el perfil que crea el trigger de la base de datos
    const { error: profileError } = await supabase
      .from('profiles')
      .update({
        full_name,
        username,
        role: role || 'cashier',
        is_active: true
      })
      .eq('id', authUser.user.id);

    if (profileError) throw profileError;

    res.status(201).json({
      message: 'Empleado creado exitosamente.',
      user: {
        id: authUser.user.id,
        email: authUser.user.email,
        username,
        full_name,
        role: role || 'cashier'
      }
    });
  } catch (error) {
    throw mapEmployeeError(error);
  }
};

export const updateEmployee = async (req: Request, res: Response) => {
  const { id } = req.params;
  const { full_name, role, is_active } = req.body ?? {};
  const username = toUsername(req.body?.username);

  if (!id) {
    throw badRequest('El ID del empleado es obligatorio.');
  }

  try {
    const { error: profileError } = await supabase
      .from('profiles')
      .update({ full_name, username, role, is_active })
      .eq('id', id);

    if (profileError) throw profileError;

    // Mantener los metadatos de Auth consistentes
    const { error: metaError } = await supabase.auth.admin.updateUserById(id, {
      user_metadata: { full_name, username }
    });
    // El perfil ya se guardó; si falla solo la copia en Auth, se registra y se continúa.
    if (metaError) req.log.warn({ err: metaError, userId: id }, 'No se pudieron actualizar los metadatos de Auth');

    res.json({ message: 'Empleado actualizado exitosamente.' });
  } catch (error) {
    throw mapEmployeeError(error);
  }
};
