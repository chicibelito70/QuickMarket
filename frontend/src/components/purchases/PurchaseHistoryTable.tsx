import { Image as ImageIcon } from 'lucide-react';
import { formatPurchaseDate } from './purchaseFilter';
import type { Purchase } from '../../types';

interface PurchaseHistoryTableProps {
  purchases: Purchase[];
  onSelect: (purchase: Purchase) => void;
}

const th = 'p-4 bg-slate-50 dark:bg-slate-800/50';

export const PurchaseHistoryTable = ({ purchases, onSelect }: PurchaseHistoryTableProps) => (
  <div className="overflow-x-auto">
    <table className="w-full text-left border-collapse">
      <thead>
        <tr className="border-b-2 border-slate-100 dark:border-slate-800 text-[10px] uppercase font-black tracking-widest text-slate-400">
          <th className={`${th} rounded-tl-xl`}>Fecha / Admin</th>
          <th className={th}>Proveedor</th>
          <th className={th}>Ítems</th>
          <th className={th}>Total</th>
          <th className={`${th} rounded-tr-xl text-right`}>Comprobante</th>
        </tr>
      </thead>
      <tbody>
        {purchases.length === 0 ? (
          <tr><td colSpan={5} className="text-center p-8 text-slate-400 font-bold">No se encontraron resultados para tu búsqueda.</td></tr>
        ) : purchases.map(p => (
          <tr key={p.id} onClick={() => onSelect(p)} className="border-b border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer group">
            <td className="p-4">
              <p className="text-xs font-bold text-slate-800 dark:text-slate-200 group-hover:text-primary-600 transition-colors">{formatPurchaseDate(p.created_at)}</p>
              <p className="text-[10px] text-slate-400 uppercase tracking-widest">Sistema</p>
            </td>
            <td className="p-4 font-bold text-slate-700 dark:text-slate-300">{p.supplier_name}</td>
            <td className="p-4">
              <div className="flex flex-col gap-1 max-w-[200px]">
                {p.purchase_items.map(item => (
                  <div key={item.id} className="flex justify-between items-center text-[10px] bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded">
                    <span className="font-bold text-slate-600 dark:text-slate-300 truncate mr-2">{item.products?.name}</span>
                    <span className="text-orange-600 dark:text-orange-400 font-black shrink-0">x{item.quantity}</span>
                  </div>
                ))}
              </div>
            </td>
            <td className="p-4 font-black text-lg text-slate-800 dark:text-white">${p.total_cost.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
            <td className="p-4 text-right">
              {p.receipt_url ? (
                <a href={p.receipt_url} onClick={e => e.stopPropagation()} target="_blank" rel="noopener noreferrer"
                  className="inline-flex items-center justify-center p-2 bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 rounded-lg hover:bg-blue-100 dark:hover:bg-blue-900/50 transition-colors"
                  title="Ver Comprobante" aria-label="Ver comprobante">
                  <ImageIcon size={18} />
                </a>
              ) : (
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">N/A</span>
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);
