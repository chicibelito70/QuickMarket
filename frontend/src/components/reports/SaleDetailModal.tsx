import { FileText, CreditCard, User, Hash, type LucideIcon } from 'lucide-react';
import { DetailModal } from './DetailModal';
import { formatTaxRate, TAX_RATE } from '../../lib/tax';
import type { SaleDetail } from '../../types';

const InfoBox = ({ icon: Icon, label, value, valueClass = '' }: { icon: LucideIcon; label: string; value: string; valueClass?: string }) => (
  <div className="p-3 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700">
    <span className="text-[9px] font-black uppercase tracking-widest text-slate-400 flex items-center gap-1"><Icon size={12} /> {label}</span>
    <p className={`font-bold text-slate-800 dark:text-slate-200 mt-1 ${valueClass}`}>{value}</p>
  </div>
);

/** Detalle de una venta: cliente, cajero, NCF y productos facturados. */
export const SaleDetailModal = ({ sale, onClose }: { sale: SaleDetail; onClose: () => void }) => (
  <DetailModal
    label={`Factura ${sale.id.slice(-6).toUpperCase()}`}
    onClose={onClose}
    header={
      <>
        <div className="flex justify-between items-start mb-4">
          <div>
            <h2 className="text-xl font-black text-slate-900 dark:text-white uppercase flex items-center gap-2"><FileText className="text-primary-500" /> Factura #{sale.id.slice(-6).toUpperCase()}</h2>
            <p className="text-xs font-bold text-slate-500 mt-1">{new Date(sale.created_at).toLocaleString('es-DO', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</p>
          </div>
          <div className="text-right">
            <p className="text-3xl font-black text-slate-900 dark:text-white">${sale.total_amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}</p>
            <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mt-1 flex items-center justify-end gap-1"><CreditCard size={12} /> {sale.payment_method}</p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4 mt-6">
          <InfoBox icon={User} label="Cliente" value={sale.customer_name || 'Venta Mostrador'} />
          <InfoBox icon={User} label="Cajero" value={sale.profiles?.full_name || 'Sistema'} valueClass="capitalize" />
          {(sale.customer_rnc || sale.ncf) && (
            <>
              <InfoBox icon={Hash} label="RNC Cliente" value={sale.customer_rnc || 'N/A'} />
              <InfoBox icon={Hash} label="NCF Generado" value={sale.ncf || 'N/A'} valueClass="!text-primary-600 font-mono" />
            </>
          )}
        </div>
      </>
    }
  >
    <h3 className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-4 ml-1">Productos Facturados</h3>
    <ul className="flex flex-col gap-3">
      {sale.sale_items.map(item => (
        <li key={item.id} className="flex justify-between items-center p-4 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/30">
          <div>
            <p className="font-bold text-sm text-slate-800 dark:text-slate-200">{item.products?.name || 'Producto Eliminado'}</p>
            <p className="text-[10px] text-slate-400 font-mono mt-0.5">{item.quantity} uni x ${item.unit_price.toFixed(2)}</p>
          </div>
          <div className="font-black text-slate-900 dark:text-white">${item.total_price.toFixed(2)}</div>
        </li>
      ))}
    </ul>

    <dl className="mt-8 border-t border-slate-200 dark:border-slate-800 pt-4 space-y-2">
      <div className="flex justify-between text-xs font-bold text-slate-500"><dt>Subtotal</dt><dd>${sale.subtotal.toFixed(2)}</dd></div>
      <div className="flex justify-between text-xs font-bold text-slate-500"><dt>ITBIS ({formatTaxRate(TAX_RATE)})</dt><dd>${sale.tax_amount.toFixed(2)}</dd></div>
      <div className="flex justify-between text-lg font-black text-slate-900 dark:text-white pt-2 border-t border-slate-100 dark:border-slate-800"><dt>Total</dt><dd>${sale.total_amount.toFixed(2)}</dd></div>
    </dl>
  </DetailModal>
);
