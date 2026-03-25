import React, { useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, Link, useLocation } from 'react-router-dom';
import { Package, ShoppingCart, LayoutDashboard, Users, FileText, Settings, LogOut, Sun, Moon, Shield } from 'lucide-react';

import Dashboard from './pages/Dashboard';
import Billing from './pages/Billing';
import Inventory from './pages/Inventory';
import Employees from './pages/Employees';
import Reports from './pages/Reports';
import Login from './pages/Login';
import { ProtectedRoute } from './components/ProtectedRoute';
import { useAuthStore } from './store/useAuthStore';
import { useThemeStore } from './store/useThemeStore';
import { supabase } from './lib/supabase';

// Layout Component
const SidebarItem = ({ icon: Icon, label, href, onClick }: any) => {
  const location = useLocation();
  const active = location.pathname === href;
  
  const commonClasses = `flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${
    active 
      ? 'bg-primary-600 text-white shadow-lg shadow-primary-200 dark:shadow-primary-900/20' 
      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
  }`;

  if (onClick) {
    return (
      <button
        onClick={onClick}
        className={`w-full text-left ${commonClasses}`}
      >
        <Icon size={20} />
        <span className="font-medium">{label}</span>
      </button>
    );
  }

  return (
    <Link
      to={href}
      className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${
        active 
          ? 'bg-primary-600 text-white shadow-lg shadow-primary-200 dark:shadow-primary-900/20' 
          : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
      }`}
    >
      <Icon size={20} />
      <span className="font-medium">{label}</span>
    </Link>
  );
};

const AppLayout = ({ children }: { children: React.ReactNode }) => {
  const { signOut, user, profile } = useAuthStore();
  const { theme, toggleTheme } = useThemeStore();
  
  const role = profile?.role || 'cashier';
  const isActive = profile?.is_active !== false;

  // Redirigir si la cuenta está bloqueada
  if (!isActive && user) {
    return (
      <div className="h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-6">
        <div className="bg-white dark:bg-slate-900 p-10 rounded-3xl shadow-2xl border dark:border-slate-800 text-center space-y-4 max-w-sm">
          <div className="bg-red-100 dark:bg-red-900/30 w-16 h-16 rounded-full flex items-center justify-center mx-auto text-red-600">
            <Shield size={32} />
          </div>
          <h2 className="text-xl font-black text-slate-800 dark:text-white uppercase tracking-tight">Acceso Bloqueado</h2>
          <p className="text-sm text-slate-500 font-medium">Tu cuenta ha sido desactivada por el administrador. Contacta con gerencia para más información.</p>
          <button onClick={() => signOut()} className="bg-primary-600 text-white w-full py-3 rounded-xl font-bold">Cerrar Sesión</button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-slate-50 dark:bg-slate-950 overflow-hidden font-sans transition-colors duration-300">
      {/* Sidebar */}
      <aside className="w-64 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col p-4 relative shadow-sm z-10 transition-colors duration-300">
        <div className="flex items-center gap-3 px-2 py-4 mb-6">
          <div className="bg-primary-600 p-2 rounded-lg text-white">
            <ShoppingCart size={24} />
          </div>
          <span className="text-xl font-black text-slate-800 dark:text-white tracking-tight">QuickMarket</span>
        </div>

        <nav className="flex flex-col gap-1">
          <SidebarItem icon={LayoutDashboard} label="Dashboard" href="/" />
          <SidebarItem icon={ShoppingCart} label="Facturación" href="/billing" />
          
          {(role === 'admin' || role === 'supervisor') && (
            <SidebarItem icon={Package} label="Inventario" href="/inventory" />
          )}

          {role === 'admin' && (
            <SidebarItem icon={Users} label="Empleados" href="/employees" />
          )}

          {(role === 'admin' || role === 'supervisor') && (
            <SidebarItem icon={FileText} label="Reportes" href="/reports" />
          )}
        </nav>

        <div className="mt-auto px-2 mb-20">
          <button 
            onClick={toggleTheme}
            className="flex items-center justify-between w-full px-4 py-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 transition-all hover:border-primary-500"
          >
            <div className="flex items-center gap-3">
              {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
              <span className="text-sm font-bold uppercase tracking-wider">{theme === 'light' ? 'Modo Oscuro' : 'Modo Claro'}</span>
            </div>
            <div className={`w-4 h-4 rounded-full ${theme === 'light' ? 'bg-slate-300' : 'bg-primary-500 shadow-lg shadow-primary-500/50'}`} />
          </button>
        </div>

        <div className="absolute bottom-4 left-4 right-4">
          <button 
            onClick={() => signOut()}
            className="flex items-center gap-3 px-4 py-3 w-full text-slate-600 dark:text-slate-400 hover:bg-red-50 dark:hover:bg-red-950/30 hover:text-red-600 rounded-lg transition-all font-medium"
          >
            <LogOut size={20} />
            <span>Cerrar Sesión</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 pb-12 overflow-y-auto">
        <header className="h-16 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between px-8 sticky top-0 z-10 transition-colors duration-300">
          <h2 className="text-lg font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-widest text-xs">Sistema QuickMarket</h2>
          <div className="flex items-center gap-3">
            <div className="text-right hidden sm:block">
              <p className="text-sm font-bold text-slate-900 dark:text-white leading-none whitespace-nowrap">{profile?.full_name || 'Cargando...'}</p>
              <p className="text-[10px] text-primary-600 dark:text-primary-400 font-bold uppercase tracking-wider">{role}</p>
            </div>
            <div className="w-10 h-10 rounded-full bg-primary-100 dark:bg-primary-900/30 flex items-center justify-center text-primary-700 dark:text-primary-400 font-black shadow-inner">
              {profile?.full_name?.charAt(0).toUpperCase() || 'U'}
            </div>
          </div>
        </header>

        <div className="max-w-7xl mx-auto">
          {children}
        </div>
      </main>
    </div>
  );
};

function App() {
  const { setSession } = useAuthStore();
  const { theme } = useThemeStore();

  useEffect(() => {
    // Apply theme to document
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [theme]);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => subscription.unsubscribe();
  }, [setSession]);

  return (
    <Router>
      <Routes>
        <Route path="/login" element={<Login />} />
        
        <Route
          path="/*"
          element={
            <ProtectedRoute>
              <AppLayout>
                <Routes>
                  <Route path="/" element={<Dashboard />} />
                  <Route path="/billing" element={
                    <ProtectedRoute allowedRoles={['admin', 'supervisor', 'cashier']}>
                      <Billing />
                    </ProtectedRoute>
                  } />
                  <Route path="/inventory" element={
                    <ProtectedRoute allowedRoles={['admin', 'supervisor']}>
                      <Inventory />
                    </ProtectedRoute>
                  } />
                  <Route path="/employees" element={
                    <ProtectedRoute allowedRoles={['admin']}>
                      <Employees />
                    </ProtectedRoute>
                  } />
                  <Route path="/reports" element={
                    <ProtectedRoute allowedRoles={['admin', 'supervisor']}>
                      <Reports />
                    </ProtectedRoute>
                  } />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </AppLayout>
            </ProtectedRoute>
          }
        />
      </Routes>
    </Router>
  );
}

export default App;
