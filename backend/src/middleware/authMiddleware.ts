import type { RequestHandler } from 'express';
import type { User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { forbidden, unauthorized } from '../lib/httpError';
import { asyncHandler } from './asyncHandler';

export type Role = 'admin' | 'supervisor' | 'cashier';

export interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  username: string | null;
  role: Role;
  is_active: boolean;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: User;
      profile?: Profile;
    }
  }
}

/**
 * Valida el Bearer token con Supabase Auth, carga el perfil y rechaza cuentas inactivas.
 * Deja el usuario en `req.user` y el perfil (con el rol) en `req.profile`.
 */
export const authenticate = asyncHandler(async (req, _res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw unauthorized('Falta el token de autorización');
  }

  const token = authHeader.slice('Bearer '.length).trim();
  const { data: { user }, error } = await supabase.auth.getUser(token);

  if (error || !user) {
    throw unauthorized('Token inválido o expirado');
  }

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .maybeSingle();

  if (profileError) throw profileError;
  if (!profile) throw forbidden('Perfil de usuario no localizado');
  if ((profile as Profile).is_active === false) throw forbidden('Cuenta bloqueada o inactiva');

  req.user = user;
  req.profile = profile as Profile;
  next();
});

/** Permite continuar solo si el perfil autenticado tiene uno de los roles indicados. */
export const requireRole = (allowedRoles: Role[]): RequestHandler => (req, _res, next) => {
  const role = req.profile?.role;
  if (!role || !allowedRoles.includes(role)) {
    next(forbidden('No tiene permisos para realizar esta acción'));
    return;
  }
  next();
};
