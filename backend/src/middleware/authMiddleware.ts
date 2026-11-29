import type { User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { unauthorized } from '../lib/httpError';
import { asyncHandler } from './asyncHandler';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: User;
    }
  }
}

/** Valida el Bearer token con Supabase Auth y deja el usuario en `req.user`. */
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

  req.user = user;
  next();
});
