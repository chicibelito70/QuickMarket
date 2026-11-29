import React, { useState } from 'react';
import { DollarSign, Loader2 } from 'lucide-react';
import { CashModal, fieldLabelClass, moneyInputClass } from './CashModal';
import { money } from './movementTypes';
import { getErrorMessage } from '../../lib/errors';

interface CloseShiftModalProps {
  expected: number;
  onConfirm: (realCash: number) => Promise<void>;
  onClose: () => void;
}

/** Arqueo de cierre: el usuario ingresa el efectivo contado y ve la diferencia. */
export const CloseShiftModal = ({ expected, onConfirm, onClose }: CloseShiftModalProps) => {
  const [realCash, setRealCash] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const counted = parseFloat(realCash);
  const difference = Number.isFinite(counted) ? Math.round((counted - expected) * 100) / 100 : null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (difference === null) return;
    if (!window.confirm('¿Estás seguro de que deseas cerrar el turno? Una vez cerrado no se podrán registrar más movimientos.')) return;
    setSaving(true);
    setError(null);
    try {
      await onConfirm(counted);
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, 'Error al cerrar el turno'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <CashModal title="Cerrar Turno" subtitle="Ingresa el efectivo total contado en caja." onClose={onClose} error={error}>
      <div className="bg-slate-50 dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700">
        <div className="flex justify-between items-center mb-1">
          <span className="text-[10px] font-bold text-slate-400 uppercase">Monto Esperado</span>
          <span className="text-sm font-black text-slate-800 dark:text-white">${money(expected)}</span>
        </div>
        <p className="text-[9px] text-slate-400 leading-tight">Monto calculado (Ventas + Apertura + Movimientos).</p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="space-y-2">
          <label htmlFor="close-real-cash" className={fieldLabelClass}>Efectivo Físico Contado</label>
          <div className="relative">
            <DollarSign className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
            <input id="close-real-cash" type="number" step="0.01" required min="0" value={realCash}
              onChange={e => setRealCash(e.target.value)} className={moneyInputClass} placeholder="0.00" />
          </div>
        </div>

        {difference !== null && (
          <div className={`p-4 rounded-2xl border flex justify-between items-center ${difference === 0 ? 'bg-emerald-50 border-emerald-100' : 'bg-amber-50 border-amber-100'}`}>
            <span className="text-[10px] font-black uppercase text-slate-500">Diferencia:</span>
            <span className={`text-sm font-black ${difference >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
              {difference >= 0 ? '+' : '-'}${money(Math.abs(difference))}
            </span>
          </div>
        )}

        <button type="submit" disabled={saving} className="w-full bg-red-600 text-white font-black py-4 rounded-2xl hover:bg-red-700 transition-all uppercase text-[10px] tracking-widest shadow-xl shadow-red-500/20">
          {saving ? <Loader2 className="animate-spin mx-auto" size={20} /> : 'Finalizar y Cerrar Turno'}
        </button>
      </form>
    </CashModal>
  );
};
