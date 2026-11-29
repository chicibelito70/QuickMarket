import { Settings } from 'lucide-react';
import { INVOICE_TYPE_LABELS } from '../../utils/invoiceHelpers';
import type { InvoiceType } from '../../types';

interface InvoiceOptionsProps {
  invoiceType: InvoiceType;
  onInvoiceTypeChange: (type: InvoiceType) => void;
  customerName: string;
  customerRnc: string;
  onCustomerNameChange: (value: string) => void;
  onCustomerRncChange: (value: string) => void;
  shiftStarted: boolean;
  /** Si se pasa, aparece el botón para abrir el turno (solo admin/supervisor). */
  onOpenCashControl?: () => void;
}

const TYPES: InvoiceType[] = ['normal', 'consumidor', 'fiscal'];
const inputClass = 'w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm outline-none focus:ring-2 focus:ring-primary-500 dark:text-white';

/** Tipo de comprobante (ticket, consumidor final, crédito fiscal) y datos del cliente. */
export const InvoiceOptions = ({
  invoiceType, onInvoiceTypeChange, customerName, customerRnc, onCustomerNameChange, onCustomerRncChange, shiftStarted, onOpenCashControl,
}: InvoiceOptionsProps) => (
  <>
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">Tipo de Comprobante</p>
        {!shiftStarted && (
          <span className="px-2 py-1 bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400 text-[8px] font-black uppercase tracking-tighter rounded-md animate-pulse">
            Turno No Iniciado
          </span>
        )}
      </div>
      <div className={`grid gap-2 ${onOpenCashControl ? 'grid-cols-[1fr_1fr_1fr_auto]' : 'grid-cols-3'}`}>
        {TYPES.map(type => (
          <button
            key={type}
            type="button"
            aria-pressed={invoiceType === type}
            onClick={() => onInvoiceTypeChange(type)}
            className={`py-2 rounded-lg font-bold text-[10px] transition-all ${
              invoiceType === type
                ? 'bg-slate-800 text-white dark:bg-primary-500 shadow-md'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            {INVOICE_TYPE_LABELS[type]}
          </button>
        ))}
        {onOpenCashControl && (
          <button
            type="button"
            aria-label="Abrir turno de caja"
            title="Abrir turno de caja"
            onClick={onOpenCashControl}
            className="px-3 py-2 rounded-lg transition-all flex items-center justify-center bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700"
          >
            <Settings size={18} />
          </button>
        )}
      </div>
    </div>

    {invoiceType !== 'normal' && (
      <div className="space-y-3 p-4 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-700 animate-in slide-in-from-right-2 duration-300">
        <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest flex items-center gap-2">
          Datos del Cliente
          {invoiceType === 'fiscal' && <span className="text-red-500">* Obligatorio</span>}
        </p>
        <div className="space-y-2">
          <input type="text" aria-label="Nombre o razón social" placeholder="Nombre / Razón Social" value={customerName}
            onChange={(e) => onCustomerNameChange(e.target.value)} className={inputClass} />
          {invoiceType === 'fiscal' && (
            <input type="text" aria-label="RNC o cédula" placeholder="RNC / Cédula" value={customerRnc}
              onChange={(e) => onCustomerRncChange(e.target.value)} className={inputClass} />
          )}
        </div>
      </div>
    )}
  </>
);
