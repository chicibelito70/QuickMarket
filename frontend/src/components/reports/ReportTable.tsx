import { AlertCircle } from 'lucide-react';
import type { Product, SaleDetail } from '../../types';

interface ReportTableProps {
  reportType: 'sales' | 'inventory';
  sales: SaleDetail[];
  products: Product[];
  onSelectSale: (sale: SaleDetail) => void;
  onSelectProduct: (product: Product) => void;
}

/** Estado del stock: agotado, bajo o saludable. */
export const StockStatus = ({ product, badge = false }: { product: Pick<Product, 'stock' | 'min_stock'>; badge?: boolean }) => {
  const base = badge ? 'inline-flex items-center gap-1 px-3 py-1.5 rounded-lg font-black text-[10px] uppercase tracking-widest' : 'font-black text-[10px] uppercase';
  if (product.stock <= 0) {
    return <span className={`${base} ${badge ? 'bg-red-100 dark:bg-red-900/30' : 'flex items-center justify-end gap-1'} text-red-600`}><AlertCircle size={14} /> Agotado</span>;
  }
  if (product.stock <= product.min_stock) {
    return <span className={`${base} ${badge ? 'bg-amber-100 dark:bg-amber-900/30 text-amber-600' : 'text-amber-500'}`}>Bajo Stock</span>;
  }
  return <span className={`${base} ${badge ? 'bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600' : 'text-emerald-500'}`}>Saludable</span>;
};

export const ReportTable = ({ reportType, sales, products, onSelectSale, onSelectProduct }: ReportTableProps) => (
  <div className="overflow-x-auto">
    <table className="w-full text-left text-sm">
      <thead className="bg-slate-50/50 dark:bg-slate-800/40 text-slate-400 font-bold uppercase text-[9px] tracking-widest">
        {reportType === 'sales' ? (
          <tr>
            <th className="px-6 py-4">Ref. INV</th>
            <th className="px-6 py-4">Fecha / Hora</th>
            <th className="px-6 py-4">Cliente</th>
            <th className="px-6 py-4 text-center">Pago</th>
            <th className="px-6 py-4 text-right">Monto</th>
          </tr>
        ) : (
          <tr>
            <th className="px-6 py-4">Producto</th>
            <th className="px-6 py-4">SKU</th>
            <th className="px-6 py-4 text-center">Stock Act.</th>
            <th className="px-6 py-4 text-center">Min. Sug.</th>
            <th className="px-6 py-4 text-right">Estatus</th>
          </tr>
        )}
      </thead>
      <tbody className="divide-y dark:divide-slate-800">
        {reportType === 'sales'
          ? sales.map(s => (
            <tr key={s.id} onClick={() => onSelectSale(s)} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer group">
              <td className="px-6 py-4 font-mono text-[10px] font-bold text-slate-400 group-hover:text-primary-500">#INV-{s.id.slice(-6).toUpperCase()}</td>
              <td className="px-6 py-4 dark:text-slate-300 font-medium">{new Date(s.created_at).toLocaleString()}</td>
              <td className="px-6 py-4 font-bold dark:text-slate-200">{s.customer_name || 'MOSTRADOR'}</td>
              <td className="px-6 py-4 text-center">
                <span className="px-2 py-1 bg-slate-100 dark:bg-slate-800 text-slate-500 rounded text-[9px] font-bold uppercase">{s.payment_method}</span>
              </td>
              <td className="px-6 py-4 text-right font-black dark:text-white group-hover:text-primary-500">${s.total_amount.toFixed(2)}</td>
            </tr>
          ))
          : products.map(p => (
            <tr key={p.id} onClick={() => onSelectProduct(p)} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer group">
              <td className="px-6 py-4 font-bold dark:text-white group-hover:text-primary-500">{p.name}</td>
              <td className="px-6 py-4 font-mono text-xs text-slate-400 group-hover:text-primary-400">{p.sku}</td>
              <td className="px-6 py-4 text-center">
                <span className={`font-black ${p.stock <= p.min_stock ? 'text-red-600' : 'text-slate-600 dark:text-slate-400'}`}>{p.stock}</span>
              </td>
              <td className="px-6 py-4 text-center text-slate-400 font-bold">{p.min_stock}</td>
              <td className="px-6 py-4 text-right"><StockStatus product={p} /></td>
            </tr>
          ))}
      </tbody>
    </table>
  </div>
);
