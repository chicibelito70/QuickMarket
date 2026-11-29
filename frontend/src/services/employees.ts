import { api } from '../lib/api';
import { getErrorMessage } from '../lib/errors';
import { supabase } from '../lib/supabase';
import type { CreateEmployeeInput, Employee, UpdateEmployeeInput } from '../types';

/** Traduce los errores conocidos del backend a mensajes para el usuario. */
export const friendlyEmployeeError = (error: unknown, fallback: string): string => {
  const msg = getErrorMessage(error, fallback);
  if (msg.includes('email_exists') || msg.includes('already been registered')) {
    return 'Este correo ya está registrado en el sistema.';
  }
  if (msg.includes('profiles_username_key')) return 'Este nombre de usuario ya está en uso.';
  return msg;
};

export const listEmployees = async (): Promise<Employee[]> => {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .order('full_name', { ascending: true });
  if (error) throw error;
  return (data ?? []) as Employee[];
};

/** Crea el usuario en Supabase Auth y su perfil, a través del backend. */
export const createEmployee = async (input: CreateEmployeeInput): Promise<void> => {
  try {
    await api.post('/api/employees', input);
  } catch (error) {
    throw new Error(friendlyEmployeeError(error, 'Error al crear empleado'));
  }
};

export const updateEmployee = async (id: string, input: UpdateEmployeeInput): Promise<void> => {
  try {
    await api.patch(`/api/employees/${encodeURIComponent(id)}`, input);
  } catch (error) {
    throw new Error(friendlyEmployeeError(error, 'Error al actualizar empleado'));
  }
};
