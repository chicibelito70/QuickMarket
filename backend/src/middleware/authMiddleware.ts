import { Request, Response, NextFunction } from 'express';
import { supabase } from '../lib/supabase';

// Extend Express Request type to include user
declare global {
  namespace Express {
    interface Request {
      user?: any;
      profile?: any;
    }
  }
}

export const authenticate = async (req: Request, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Falta el token de autorización' });
  }

  const token = authHeader.split(' ')[1];

  try {
    const { data: { user }, error } = await supabase.auth.getUser(token);

    if (error || !user) {
      return res.status(401).json({ error: 'Token inválido o expirado' });
    }

    // Fetch profile to get role and active status
    const { data: profile } = await supabase
      .from('profiles')
      .select('role, is_active')
      .eq('id', user.id)
      .single();

    if (!profile || !profile.is_active) {
      return res.status(403).json({ error: 'Cuenta inactiva o perfil no encontrado' });
    }

    req.user = { ...user, role: profile.role };

    // Fetch the user profile from DB to enforce RBAC and active status
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .single();

    if (profileError || !profile) {
      return res.status(403).json({ error: 'Perfil de usuario no localizado' });
    }

    if (profile.is_active === false) {
      return res.status(403).json({ error: 'Cuenta bloqueada o inactiva' });
    }

    req.user = user;
    req.profile = profile;

    next();
  } catch (err: any) {
    // Avoid exposing the actual error trace to the client
    console.error('Auth Middleware Fault:', err?.message || 'Unknown');
    res.status(500).json({ error: 'Error interno del servidor en validación de seguridad' });
  }
};

export const requireRole = (allowedRoles: string[]) => {
  return (req: Request, res: Response, next: NextFunction) => {

    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ error: 'No tiene permisos para realizar esta acción' });
    }

    if (!req.profile || !req.profile.role) {
      return res.status(403).json({ error: 'Privilegios insuficientes o no identificados' });
    }

    if (!allowedRoles.includes(req.profile.role)) {
      return res.status(403).json({ error: `Acceso denegado. Se requiere nivel de acceso superior.` });
    }

    next();
  };
};
