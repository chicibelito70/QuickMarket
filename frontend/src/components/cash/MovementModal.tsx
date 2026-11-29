import React, { useState } from 'react';
import { DollarSign, Loader2 } from 'lucide-react';
import { CashModal, fieldLabelClass, moneyInputClass } from './CashModal';
import { MOVEMENT_TYPES } from './movementTypes';
import { getErrorMessage } from '../../lib/errors';
import type { CashMovementType } from '../../types';

interface MovementModalProps {
  onSave: (type: CashMovementType, amount: number, description: string) => Promise<void>;
  onClose: () => void;
}

const TYPE_ORDER: CashMovementType[] = ['expense', 'income', 'withdrawal'];

/** Registra un gasto, un ingreso extra o un retiro. */
export const MovementModal = ({ onSave, onClose }: MovementModalProps) => {
  const [type, setType] = useState<CashMovementType>('expense');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const value = parseFloat(amount);
    if (!Number.isFinite(value) || value <= 0) {
      setError('El monto debe ser mayor que 0.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave(type, value, description);
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, 'Error al registrar el movimiento'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <CashModal title="Nuevo Movimiento" subtitle="Registra un gasto, ingreso o retiro." onClose={onClose} error={error}>
      <div className="grid grid-cols-3 gap-2" role="group" aria-label="Tipo de movimiento">
        {TYPE_ORDER.map(t => (
          <button key={t} type="button" aria-pressed={type === t} onClick={() => setType(t)}
            className={`py-2.5 rounded-xl font-black text-[10px] uppercase tracking-wide transition-all ${type === t ? 'bg-slate-900 dark:bg-primary-600 text-white shadow-md' : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'}`}>
            {MOVEMENT_TYPES[t].label}
          </button>
        ))}
      </div>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="space-y-2">
          <label htmlFor="mov-amount" className={fieldLabelClass}>Monto</label>
          <div className="relative">
            <DollarSign className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
            <input id="mov-amount" type="number" step="0.01" required min="0.01" value={amount}
              onChange={e => setAmount(e.target.value)} className={moneyInputClass} placeholder="0.00" />
          </div>
        </div>
        <div className="space-y-2">
          <label htmlFor="mov-description" className={fieldLabelClass}>Descripción</label>
          <input id="mov-description" type="text" value={description} maxLength={500}
            onChange={e => setDescription(e.target.value)}
            className="w-full px-4 py-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-primary-500 font-bold"
            placeholder="Ej: Compra de botellón, retiro para banco..." />
        </div>
        <button type="submit" disabled={saving}
          className={`w-full text-white font-black py-4 rounded-2xl transition-all uppercase text-[10px] tracking-widest shadow-xl disabled:opacity-50 ${MOVEMENT_TYPES[type].button}`}>
          {saving ? <Loader2 className="animate-spin mx-auto" size={20} /> : `Registrar ${MOVEMENT_TYPES[type].label}`}
        </button>
      </form>
    </CashModal>
  );
};
