import { ArrowRight, Package, ShoppingCart, Users } from 'lucide-react';
import type { Role } from '../../types';

interface QuickActionsProps {
  role: Role;
  onNavigate: (path: string) => void;
}

/** Accesos rápidos del dashboard según el rol. */
export const QuickActions = ({ role, onNavigate }: QuickActionsProps) => (
  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
    {(role === 'admin' || role === 'supervisor') && (
      <div className="bg-gradient-to-br from-primary-600 to-blue-700 p-8 rounded-[2rem] text-white shadow-xl shadow-primary-500/20 relative overflow-hidden group">
        <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -mr-16 -mt-16 group-hover:scale-150 transition-transform duration-700"></div>
        <h3 className="text-xl font-black mb-1 relative z-10 flex items-center gap-2">Inventario <Package size={20} /></h3>
        <p className="text-primary-100 text-xs mb-6 relative z-10 font-medium opacity-80">Gestión de stock en tiempo real.</p>
        <button type="button" onClick={() => onNavigate('/inventory')} className="bg-white text-primary-600 px-6 py-3 rounded-xl font-black text-xs uppercase tracking-widest hover:shadow-lg transition-all active:scale-95">Gestionar Ahora</button>
      </div>
    )}
    <button type="button" onClick={() => onNavigate('/billing')}
      className="text-left bg-white dark:bg-slate-900 p-8 rounded-[2rem] border border-slate-200 dark:border-slate-800 shadow-sm group hover:border-emerald-500 transition-all">
      <div className="flex justify-between items-start mb-6">
        <div className="p-3 rounded-2xl bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 transition-transform group-hover:scale-110">
          <ShoppingCart size={24} />
        </div>
        <ArrowRight size={20} className="text-slate-300 group-hover:text-emerald-500 group-hover:translate-x-1 transition-all" />
      </div>
      <h3 className="text-lg font-black text-slate-800 dark:text-white uppercase tracking-tighter">Nueva Factura</h3>
      <p className="text-slate-500 dark:text-slate-400 text-xs font-medium mt-1">Acceso rápido al punto de venta.</p>
    </button>
    {role === 'admin' && (
      <button type="button" onClick={() => onNavigate('/employees')}
        className="text-left bg-white dark:bg-slate-900 p-8 rounded-[2rem] border border-slate-200 dark:border-slate-800 shadow-sm group hover:border-purple-500 transition-all">
        <div className="flex justify-between items-start mb-6">
          <div className="p-3 rounded-2xl bg-purple-100 dark:bg-purple-900/30 text-purple-600 transition-transform group-hover:scale-110">
            <Users size={24} />
          </div>
          <ArrowRight size={20} className="text-slate-300 group-hover:text-purple-500 group-hover:translate-x-1 transition-all" />
        </div>
        <h3 className="text-lg font-black text-slate-800 dark:text-white uppercase tracking-tighter">Colaboradores</h3>
        <p className="text-slate-500 dark:text-slate-400 text-xs font-medium mt-1">Control de acceso y perfiles.</p>
      </button>
    )}
  </div>
);
