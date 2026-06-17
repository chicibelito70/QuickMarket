import { Request, Response } from 'express';
import { supabase } from '../lib/supabase';

export const createEmployee = async (req: Request, res: Response) => {
  let { email, password, full_name, role, username } = req.body;

  // Convert empty username to null to avoid uniqueness violation on empty strings
  const finalUsername = username && username.trim() !== '' ? username.trim() : null;

  if (!email || !password || !full_name) {
    return res.status(400).json({ error: 'Faltan campos obligatorios (email, password, nombre).' });
  }

  try {
    // 1. Create User in Supabase Auth (using Service Role Client)
    const { data: authUser, error: authError } = await supabase.auth.admin.createUser({
      email,
      password,
      user_metadata: { full_name, username: finalUsername },
      email_confirm: true // Force confirmation so the user can log in immediately
    });

    if (authError) throw authError;

    if (!authUser.user) throw new Error('No se pudo crear el usuario en Auth.');

    // 2. Update the profile created by the DB trigger
    // We update the 'role' which is 'cashier' by default and common fields
    const tenantId = req.profile?.role === 'master'
      ? req.body.tenant_id || null
      : req.profile?.tenant_id || null;

    const { error: profileError } = await supabase
      .from('profiles')
      .update({ 
        full_name, 
        username: finalUsername,
        role: role || 'cashier',
        tenant_id: tenantId,
        is_active: true
      })
      .eq('id', authUser.user.id);

    if (profileError) throw profileError;

    res.status(201).json({ 
      message: 'Empleado creado exitosamente.', 
      user: {
        id: authUser.user.id,
        email: authUser.user.email,
        username: finalUsername,
        full_name,
        role: role || 'cashier'
      }
    });

  } catch (error: any) {
    console.error('Error creating employee:', error);
    res.status(400).json({ error: error.message });
  }
};

export const updateEmployee = async (req: Request, res: Response) => {
  const { id } = req.params;
  const { full_name, role, username, is_active } = req.body;

  if (!id) {
    return res.status(400).json({ error: 'El ID del empleado es obligatorio.' });
  }

  // Handle username as null if empty
  const finalUsername = username && username.trim() !== '' ? username.trim() : null;

  try {
    let query = supabase
      .from('profiles')
      .update({ 
        full_name, 
        username: finalUsername,
        role,
        is_active
      })
      .eq('id', id);

    if (req.profile?.role !== 'master') {
      query = query.eq('tenant_id', req.profile?.tenant_id);
    }

    const { error: profileError } = await query;
    if (profileError) throw profileError;

    // Also update auth metadata for consistency
    await supabase.auth.admin.updateUserById(id, {
      user_metadata: { full_name, username: finalUsername }
    });

    res.json({ message: 'Empleado actualizado exitosamente.' });
  } catch (error: any) {
    console.error('Error updating employee:', error);
    res.status(400).json({ error: error.message });
  }
};
