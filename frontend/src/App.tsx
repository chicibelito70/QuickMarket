import { BrowserRouter as Router, Routes, Route, Navigate, Link, useLocation } from 'react-router-dom';
import { Package, ShoppingCart, LayoutDashboard, Users, FileText, Settings, LogOut } from 'lucide-react';

import Dashboard from './pages/Dashboard';
import Billing from './pages/Billing';
import Inventory from './pages/Inventory';
import Employees from './pages/Employees';
import Reports from './pages/Reports';

// Layout Component
const SidebarItem = ({ icon: Icon, label, href }: any) => {
  const location = useLocation();
  const active = location.pathname === href;
  
  return (
    <Link
      to={href}
      className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${
        active ? 'bg-primary-600 text-white shadow-lg shadow-primary-200' : 'text-slate-600 hover:bg-slate-100'
      }`}
    >
      <Icon size={20} />
      <span className="font-medium">{label}</span>
    </Link>
  );
};

const AppLayout = ({ children }: { children: React.ReactNode }) => {
  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Sidebar - Responsive (Hidden on small, Toggleable or Drawer later) */}
      <aside className="w-64 bg-white border-r border-slate-200 p-4 fixed h-full hidden lg:block">
        <div className="flex items-center gap-2 mb-8 px-2">
          <div className="bg-primary-600 p-2 rounded-lg text-white">
            <ShoppingCart size={24} />
          </div>
          <span className="text-xl font-bold text-slate-900 text-primary-600">QuickMarket</span>
        </div>

        <nav className="flex flex-col gap-1">
          <SidebarItem icon={LayoutDashboard} label="Dashboard" href="/" />
          <SidebarItem icon={ShoppingCart} label="Facturación" href="/billing" />
          <SidebarItem icon={Package} label="Inventario" href="/inventory" />
          <SidebarItem icon={Users} label="Empleados" href="/employees" />
          <SidebarItem icon={FileText} label="Reportes" href="/reports" />
        </nav>

        <div className="absolute bottom-4 left-4 right-4">
          <SidebarItem icon={LogOut} label="Cerrar Sesión" href="/logout" />
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 lg:ml-64 pb-12">
        <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-8 sticky top-0 z-10">
          <h2 className="text-lg font-semibold text-slate-700">Panel de Control</h2>
          <div className="flex items-center gap-3">
            <div className="text-right">
              <p className="text-sm font-medium text-slate-900">Juan Pérez</p>
              <p className="text-xs text-slate-500 capitalize px-2 inline-block bg-slate-100 rounded">Administrador</p>
            </div>
            <div className="w-10 h-10 rounded-full bg-primary-100 flex items-center justify-center text-primary-700 font-bold">
              JP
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
  return (
    <Router>
      <AppLayout>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/billing" element={<Billing />} />
          <Route path="/inventory" element={<Inventory />} />
          <Route path="/employees" element={<Employees />} />
          <Route path="/reports" element={<Reports />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppLayout>
    </Router>
  );
}

export default App;
