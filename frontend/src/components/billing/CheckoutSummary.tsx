import type { ReactNode } from 'react';
import { CreditCard, Banknote, QrCode, Receipt, type LucideIcon } from 'lucide-react';
import { taxLabel } from '../../utils/taxLabel';
import type { PaymentMethod } from '../../types';
import type { SaleTotals } from '../../utils/saleTotals';

export interface InvoiceInfo {
  fileName: string;
}

interface CheckoutSummaryProps {
  totals: SaleTotals;
  /** Tasa común del carrito, o null si se mezclan tasas. */
  taxRate: number | null;
  paymentMethod: PaymentMethod;
  onPaymentMethodChange: (method: PaymentMethod) => void;
  onConfirm: () => void;
  canConfirm: boolean;
  isProcessing: boolean;
  success: boolean;
  invoiceInfo: InvoiceInfo | null;
  /** Contenido arriba del título (por ejemplo, el balance de caja). */
  header?: ReactNode;
  /** Contenido entre los totales y el método de pago (tipo de comprobante). */
  beforePayment?: ReactNode;
  /** Contenido entre el método de pago y el botón (efectivo recibido). */
  afterPayment?: ReactNode;
}

const PAYMENT_OPTIONS: { value: PaymentMethod; label: string; icon: LucideIcon; extraClass?: string }[] = [
  { value: 'cash', label: 'Efectivo', icon: Banknote },
  { value: 'card', label: 'Tarjeta', icon: CreditCard },
  { value: 'transfer', label: 'Transf.', icon: QrCode, extraClass: 'col-span-2 lg:col-span-1' },
];

/** Panel derecho del POS: totales, comprobante, método de pago y confirmación. */
export const CheckoutSummary = ({
  totals, taxRate, paymentMethod, onPaymentMethodChange, onConfirm, canConfirm, isProcessing, success, invoiceInfo,
  header, beforePayment, afterPayment,
}: CheckoutSummaryProps) => (
  <div className="bg-white dark:bg-slate-900 p-6 rounded-xl shadow-md border border-slate-200 dark:border-slate-800 flex flex-col gap-6 sticky top-24 max-h-[calc(100vh-120px)] overflow-y-auto custom-scrollbar">
    {header}

    <h3 className="text-lg font-bold text-slate-800 dark:text-white flex items-center gap-2 border-b dark:border-slate-800 pb-4">
      <Receipt className="text-primary-600" size={20} />
      Finalizar Venta
    </h3>

    <dl className="space-y-3">
      <div className="flex justify-between text-sm text-slate-500 dark:text-slate-400">
        <dt>Subtotal</dt>
        <dd className="font-medium dark:text-slate-200">${totals.subtotal.toFixed(2)}</dd>
      </div>
      <div className="flex justify-between text-sm text-slate-500 dark:text-slate-400">
        <dt>{taxLabel(taxRate)}</dt>
        <dd className="font-medium dark:text-slate-200">${totals.tax.toFixed(2)}</dd>
      </div>
      <div className="flex justify-between text-xl font-black text-slate-900 dark:text-white pt-2 border-t dark:border-slate-800">
        <dt>TOTAL</dt>
        <dd className="text-primary-600 dark:text-primary-400 tracking-tighter">${totals.total.toFixed(2)}</dd>
      </div>
    </dl>

    {beforePayment}

    <div className="space-y-3">
      <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">Método de Pago</p>
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-2">
        {PAYMENT_OPTIONS.map(({ value, label, icon: Icon, extraClass }) => (
          <button
            key={value}
            type="button"
            aria-pressed={paymentMethod === value}
            onClick={() => onPaymentMethodChange(value)}
            className={`flex items-center justify-center gap-2 py-3 rounded-xl font-bold text-sm transition-all ${extraClass ?? ''} ${
              paymentMethod === value
                ? 'bg-primary-600 text-white shadow-lg shadow-primary-200 dark:shadow-primary-900/30'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            <Icon size={18} />
            {label}
          </button>
        ))}
      </div>
    </div>

    {afterPayment}

    <button
      type="button"
      disabled={!canConfirm || isProcessing}
      onClick={onConfirm}
      className="w-full bg-slate-900 dark:bg-primary-600 text-white py-4 rounded-xl font-black text-sm uppercase tracking-widest hover:opacity-90 disabled:bg-slate-200 disabled:text-slate-400 transition-all shadow-xl shadow-slate-200 dark:shadow-none"
    >
      {isProcessing ? 'Procesando...' : 'Confirmar Todo'}
    </button>

    {success && (
      <div role="status" className="p-4 bg-green-50 dark:bg-green-950/20 border border-green-200 dark:border-green-900/30 rounded-xl flex items-center gap-3 animate-in fade-in slide-in-from-bottom-2">
        <div className="w-8 h-8 rounded-full bg-green-500 flex items-center justify-center text-white shrink-0">
          <Receipt size={16} />
        </div>
        <div className="min-w-0">
          <p className="text-green-800 dark:text-green-200 font-bold text-sm">¡Venta Exitosa!</p>
          <p className="text-green-600 dark:text-green-400 text-xs">La factura se ha generado correctamente.</p>
          {invoiceInfo && (
            <p className="text-green-500 dark:text-green-500 text-[10px] font-mono mt-1 truncate">📄 {invoiceInfo.fileName}</p>
          )}
        </div>
      </div>
    )}
  </div>
);
