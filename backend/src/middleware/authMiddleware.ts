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

    // Fetch full profile from DB to enforce RBAC and active status
    const { data: userProfile, error: profileError } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .single();

    if (profileError || !userProfile) {
      return res.status(403).json({ error: 'Perfil de usuario no localizado' });
    }

    if (userProfile.is_active === false) {
      return res.status(403).json({ error: 'Cuenta bloqueada o inactiva' });
    }

    req.user = { ...user, role: userProfile.role };
    req.profile = userProfile;

    next();
  } catch (err: any) {
    // Avoid exposing the actual error trace to the client
    console.error('Auth Middleware Fault:', err?.message || 'Unknown');
    res.status(500).json({ error: 'Error interno del servidor en validación de seguridad' });
  }
};

export const requireRole = (allowedRoles: string[]) => {
  return (req: Request, res: Response, next: NextFunction) => {

    const userRole = req.user?.role;
    const profileRole = req.profile?.role;
    const isMaster = userRole === 'master' || profileRole === 'master';

    if (!req.user || (!allowedRoles.includes(userRole) && !isMaster)) {
      return res.status(403).json({ error: 'No tiene permisos para realizar esta acción' });
    }

    if (!req.profile || !profileRole) {
      return res.status(403).json({ error: 'Privilegios insuficientes o no identificados' });
    }

    if (!allowedRoles.includes(profileRole) && !isMaster) {
      return res.status(403).json({ error: `Acceso denegado. Se requiere nivel de acceso superior.` });
    }

    next();
  };
};
