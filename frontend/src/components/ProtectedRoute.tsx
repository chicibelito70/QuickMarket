import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuthStore } from '../store/useAuthStore';

interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles?: ('master' | 'admin' | 'supervisor' | 'cashier')[];
}

export const ProtectedRoute = ({ children, allowedRoles }: ProtectedRouteProps) => {
  const { session, profile, isLoading } = useAuthStore();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 transition-colors duration-300">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  if (!session) {
    return <Navigate to="/login" replace />;
  }

  // If user is not active, the layout handles the block (in App.tsx), 
  // but we can also add a basic check here if needed.
  if (profile?.is_active === false) {
    return <>{children}</>; // Let AppLayout show the Blocked UI
  }

  // Role check (master users are allowed for all protected routes)
  if (allowedRoles && profile && profile.role !== 'master' && !allowedRoles.includes(profile.role)) {
    console.warn(`Access denied for role: ${profile.role}. Allowed: ${allowedRoles}`);
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
};
