import React, { useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, Link, useLocation } from 'react-router-dom';
import { Package, ShoppingCart, LayoutDashboard, Users, FileText, LogOut, Sun, Moon, Shield, Menu, X, Banknote, Truck, type LucideIcon } from 'lucide-react';

import Dashboard from './pages/Dashboard';
import Billing from './pages/Billing';
import Inventory from './pages/Inventory';
import Employees from './pages/Employees';
import Settings from './pages/Settings';
import Customers from './pages/Customers';
import { Settings as SettingsIcon } from 'lucide-react';
import Reports from './pages/Reports';
import Cash from './pages/Cash';
import Purchases from './pages/Purchases';
import Login from './pages/Login';
import ResetPassword from './pages/ResetPassword';
import { ProtectedRoute } from './components/ProtectedRoute';
import { Toaster } from './components/Toaster';
import { UserCard } from './components/UserCard';
import { useAuthStore } from './store/useAuthStore';
import { useThemeStore } from './store/useThemeStore';
import { supabase } from './lib/supabase';
import { getSettings, type ModulePermission, type RolePermissions } from './services/settings';

const DEFAULT_ROLE_PERMISSIONS: RolePermissions = {
  supervisor: ['billing', 'cash', 'inventory', 'purchases', 'reports'],
  cashier: ['billing', 'cash'],
};

// Layout Component
interface SidebarItemProps {
  icon: LucideIcon;
  label: string;
  href: string;
  onClick?: () => void;
}

const SidebarItem = ({ icon: Icon, label, href, onClick }: SidebarItemProps) => {
  const location = useLocation();
  const active = location.pathname === href;
  
  const commonClasses = `flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${
    active 
      ? 'bg-primary-600 text-white shadow-lg shadow-primary-200 dark:shadow-primary-900/20' 
      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
  }`;

  return (
    <Link
      to={href}
      onClick={onClick}
      className={commonClasses}
    >
      <Icon size={20} />
      <span className="font-medium">{label}</span>
    </Link>
  );
};

const AppLayout = ({ children }: { children: React.ReactNode }) => {
  const { signOut, user, profile } = useAuthStore();
  const { theme, toggleTheme } = useThemeStore();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = React.useState(false);
  
  const role = profile?.role || 'cashier';
  const isActive = profile?.is_active !== false;
  const [rolePermissions, setRolePermissions] = React.useState<RolePermissions>(DEFAULT_ROLE_PERMISSIONS);

  React.useEffect(() => {
    if (!user) return;
    getSettings()
      .then((s) => {
        if (s.role_permissions) {
          setRolePermissions(s.role_permissions);
        }
      })
      .catch(() => {});
  }, [user]);

  const canAccess = (mod: ModulePermission): boolean => {
    if (role === 'admin') return true;
    if (role === 'supervisor' || role === 'cashier') {
      return rolePermissions[role]?.includes(mod) ?? false;
    }
    return false;
  };

  const toggleMobileMenu = () => setIsMobileMenuOpen(!isMobileMenuOpen);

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
      {/* Mobile Menu Overlay */}
      {isMobileMenuOpen && (
        <div 
          className="fixed inset-0 bg-slate-900/50 z-40 lg:hidden backdrop-blur-sm"
          onClick={toggleMobileMenu}
        />
      )}

      {/* Mobile Drawer */}
      <aside 
        className={`fixed top-0 left-0 bottom-0 w-72 bg-white dark:bg-slate-900 z-50 transform transition-transform duration-300 lg:hidden ${
          isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        } p-6 shadow-2xl border-r dark:border-slate-800`}
      >
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-3">
            <div className="bg-primary-600 p-2 rounded-lg text-white">
              <ShoppingCart size={20} />
            </div>
            <span className="text-xl font-black dark:text-white">QuickMarket</span>
          </div>
          <button onClick={toggleMobileMenu} className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg">
            <X size={24} className="text-slate-400" />
          </button>
        </div>

        <nav className="flex flex-col gap-2">
          <SidebarItem icon={LayoutDashboard} label="Dashboard" href="/" onClick={toggleMobileMenu} />
          <SidebarItem icon={ShoppingCart} label="Facturación" href="/billing" onClick={toggleMobileMenu} />
          <SidebarItem icon={Banknote} label="Caja" href="/cash" onClick={toggleMobileMenu} />
          {(role === 'admin' || role === 'supervisor') && (
            <>
              <SidebarItem icon={Package} label="Inventario" href="/inventory" onClick={toggleMobileMenu} />
              <SidebarItem icon={Truck} label="Compras" href="/purchases" onClick={toggleMobileMenu} />
            </>
          )}
          {role === 'admin' && (
            <>
              <SidebarItem icon={Users} label="Empleados" href="/employees" onClick={toggleMobileMenu} />
              <SidebarItem icon={SettingsIcon} label="Configuración" href="/settings" onClick={toggleMobileMenu} />
            </>
          )}
          {(role === 'admin' || role === 'supervisor') && (
            <SidebarItem icon={FileText} label="Reportes" href="/reports" onClick={toggleMobileMenu} />
          )}
        </nav>

        <div className="absolute bottom-6 left-6 right-6 space-y-4">
          <button 
            onClick={toggleTheme}
            className="flex items-center justify-between w-full px-4 py-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 transition-all"
          >
            <div className="flex items-center gap-3">
              {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
              <span className="text-sm font-bold uppercase tracking-wider">Tema</span>
            </div>
            <div className={`w-3 h-3 rounded-full ${theme === 'light' ? 'bg-slate-300' : 'bg-primary-500'}`} />
          </button>
          
          <button 
            onClick={() => signOut()}
            className="flex items-center gap-3 px-4 py-3 w-full text-slate-600 dark:text-slate-400 hover:bg-red-50 dark:hover:bg-red-950/30 hover:text-red-600 rounded-lg transition-all font-medium"
          >
            <LogOut size={20} />
            <span>Cerrar Sesión</span>
          </button>
        </div>
      </aside>

      {/* Sidebar - Desktop */}
      <aside className="w-64 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col p-4 relative shadow-sm z-10 transition-colors duration-300 hidden lg:flex">
        <div className="flex items-center gap-3 px-2 py-4 mb-6">
          <div className="bg-primary-600 p-2 rounded-lg text-white">
            <ShoppingCart size={24} />
          </div>
          <span className="text-xl font-black text-slate-800 dark:text-white tracking-tight">QuickMarket</span>
        </div>

        <nav className="flex flex-col gap-1">
          <SidebarItem icon={LayoutDashboard} label="Dashboard" href="/" />
          <SidebarItem icon={ShoppingCart} label="Facturación" href="/billing" />
          <SidebarItem icon={Banknote} label="Caja" href="/cash" />
          
          {(role === 'admin' || role === 'supervisor') && (
            <>
              <SidebarItem icon={Package} label="Inventario" href="/inventory" />
              <SidebarItem icon={Truck} label="Compras" href="/purchases" />
            </>
          )}

          {role === 'admin' && (
            <>
              <SidebarItem icon={Users} label="Empleados" href="/employees" />
              <SidebarItem icon={SettingsIcon} label="Configuración" href="/settings" />
            </>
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
        <header className="h-16 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between px-4 lg:px-8 sticky top-0 z-10 transition-colors duration-300">
          <div className="flex items-center gap-3">
            <button 
              onClick={toggleMobileMenu}
              className="lg:hidden p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
            >
              <Menu size={24} className="text-slate-600 dark:text-slate-400" />
            </button>
            <h2 className="text-lg font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-widest text-[10px] lg:text-xs">Sistema QuickMarket</h2>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right hidden xs:block">
              <div className="flex flex-col items-end">
                <p className="text-sm font-bold text-slate-900 dark:text-white leading-none whitespace-nowrap">{profile?.full_name || 'Cargando...'}</p>
                {profile?.username && (
                  <p className="text-[9px] text-slate-400 font-bold lowercase tracking-tighter mt-0.5">@{profile.username}</p>
                )}
              </div>
              <p className="text-[10px] text-primary-600 dark:text-primary-400 font-bold uppercase tracking-wider">{role}</p>
            </div>
            <UserCard fullName={profile?.full_name} username={profile?.username} email={user?.email} role={role} />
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
      <Toaster />
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        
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
                  <Route path="/cash" element={
                    <ProtectedRoute allowedRoles={['admin', 'supervisor', 'cashier']}>
                      <Cash />
                    </ProtectedRoute>
                  } />
                  <Route path="/customers" element={
                    <ProtectedRoute allowedRoles={['admin', 'supervisor', 'cashier']}>
                      <Customers />
                    </ProtectedRoute>
                  } />
                  <Route path="/inventory" element={
                    <ProtectedRoute allowedRoles={['admin', 'supervisor']}>
                      <Inventory />
                    </ProtectedRoute>
                  } />
                  <Route path="/purchases" element={
                    <ProtectedRoute allowedRoles={['admin', 'supervisor']}>
                      <Purchases />
                    </ProtectedRoute>
                  } />
                  <Route path="/employees" element={
                    <ProtectedRoute allowedRoles={['admin']}>
                      <Employees />
                    </ProtectedRoute>
                  } />
                  <Route path="/settings" element={
                    <ProtectedRoute allowedRoles={['admin']}>
                      <Settings />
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
