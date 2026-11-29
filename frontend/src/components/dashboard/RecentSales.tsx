import { ArrowRight, Receipt, ShoppingCart } from 'lucide-react';
import type { Sale } from '../../types';

interface RecentSalesProps {
  sales: Sale[];
  /** Si se pasa, aparecen los enlaces al reporte completo. */
  onOpenReports?: () => void;
}

export const RecentSales = ({ sales, onOpenReports }: RecentSalesProps) => (
  <div className="bg-white dark:bg-slate-900 p-8 rounded-[2rem] border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col gap-6">
    <div className="flex justify-between items-center">
      <h3 className="font-black text-slate-800 dark:text-white uppercase tracking-widest text-xs">Ventas Recientes</h3>
      {onOpenReports && (
        <button type="button" aria-label="Ver reportes" onClick={onOpenReports}
          className="p-2 bg-slate-50 dark:bg-slate-800 rounded-xl text-slate-400 hover:text-primary-600 transition-colors"><ArrowRight size={18} /></button>
      )}
    </div>
    <ul className="flex flex-col gap-4">
      {sales.map((sale) => (
        <li key={sale.id} className="flex items-center gap-4 p-4 rounded-2xl border border-slate-100 dark:border-slate-800 hover:border-primary-200 dark:hover:border-primary-900 transition-all group">
          <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400 group-hover:bg-primary-100 dark:group-hover:bg-primary-900/30 group-hover:text-primary-600 transition-colors">
            <Receipt size={20} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold text-slate-800 dark:text-slate-200 truncate">{sale.customer_name || 'Venta Mostrador'}</p>
            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-0.5">
              {new Date(sale.created_at).toLocaleTimeString('es-DO', { hour: '2-digit', minute: '2-digit' })} · {sale.payment_method}
            </p>
          </div>
          <p className="text-sm font-black text-slate-900 dark:text-white">${sale.total_amount.toFixed(2)}</p>
        </li>
      ))}
      {sales.length === 0 && (
        <li className="flex flex-col items-center py-12 text-slate-400 gap-3">
          <ShoppingCart size={32} strokeWidth={1} />
          <p className="text-xs font-bold uppercase tracking-widest">Sin ventas registradas</p>
        </li>
      )}
    </ul>
    {onOpenReports && (
      <button type="button" onClick={onOpenReports}
        className="mt-2 w-full py-4 text-[10px] font-black text-primary-600 dark:text-primary-400 hover:bg-primary-50 dark:hover:bg-primary-950/20 rounded-2xl transition-all uppercase tracking-[0.2em]">
        Ver Reporte Completo
      </button>
    )}
  </div>
);
