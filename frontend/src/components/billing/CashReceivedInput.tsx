import { AlertTriangle } from 'lucide-react';

interface CashReceivedInputProps {
  value: string;
  onChange: (value: string) => void;
  total: number;
  /** Efectivo disponible en caja; si el cambio lo supera se muestra un aviso. */
  availableCash?: number;
  onOpenCashControl?: () => void;
}

/** Efectivo recibido del cliente, con el cambio a devolver. */
export const CashReceivedInput = ({ value, onChange, total, availableCash, onOpenCashControl }: CashReceivedInputProps) => {
  const received = parseFloat(value);
  const change = Number.isFinite(received) && received > total ? Math.round((received - total) * 100) / 100 : 0;
  const notEnoughCash = change > 0 && availableCash !== undefined && change > availableCash;

  return (
    <div className="space-y-3 animate-in slide-in-from-top-2 duration-300">
      <label htmlFor="cash-received" className="block text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">Efectivo Recibido</label>
      <div className="relative">
        <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-bold">$</span>
        <input
          id="cash-received"
          type="number"
          min="0"
          step="0.01"
          placeholder="0.00"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full pl-8 pr-4 py-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-primary-500 font-bold text-slate-800 dark:text-white"
        />
      </div>

      {change > 0 && (
        <div className="flex justify-between items-center px-4 py-2 bg-primary-50 dark:bg-primary-900/20 rounded-lg border border-primary-100 dark:border-primary-900/30">
          <span className="text-xs font-bold text-primary-700 dark:text-primary-400 uppercase">Cambio:</span>
          <span className="text-lg font-black text-primary-600 dark:text-primary-400">${change.toFixed(2)}</span>
        </div>
      )}

      {notEnoughCash && (
        <div role="alert" className="p-3 bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/30 rounded-xl flex items-center gap-2">
          <AlertTriangle size={16} className="text-amber-600 shrink-0" />
          <p className="text-[10px] font-bold text-amber-700 dark:text-amber-400 leading-tight">
            ATENCIÓN: No hay suficiente efectivo en caja para devolver ${change.toFixed(2)}.
            {onOpenCashControl && (
              <button type="button" onClick={onOpenCashControl} className="ml-1 text-primary-600 underline font-black">
                Ingresar fondo ahora
              </button>
            )}
          </p>
        </div>
      )}
    </div>
  );
};
