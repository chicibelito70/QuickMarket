import React, { useState } from 'react';
import { DollarSign, Banknote, Loader2 } from 'lucide-react';
import { CashModal, fieldLabelClass, moneyInputClass } from './CashModal';
import { getErrorMessage } from '../../lib/errors';

interface CashSettingsModalProps {
  initialOpening: number;
  initialPetty: number;
  onSave: (opening: number, petty: number) => Promise<void>;
  onClose: () => void;
}

/** Abre el turno: fondo de apertura y caja chica del día. */
export const CashSettingsModal = ({ initialOpening, initialPetty, onSave, onClose }: CashSettingsModalProps) => {
  const [opening, setOpening] = useState(String(initialOpening));
  const [petty, setPetty] = useState(String(initialPetty));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await onSave(parseFloat(opening) || 0, parseFloat(petty) || 0);
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, 'Error al actualizar la caja'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <CashModal title="Abrir Turno" subtitle="Configura los fondos del día de hoy." onClose={onClose} error={error}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="space-y-2">
          <label htmlFor="cash-opening" className={fieldLabelClass}>Fondo de Apertura</label>
          <div className="relative">
            <DollarSign className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
            <input id="cash-opening" type="number" step="0.01" min="0" required value={opening}
              onChange={e => setOpening(e.target.value)} className={moneyInputClass} />
          </div>
        </div>
        <div className="space-y-2">
          <label htmlFor="cash-petty" className={fieldLabelClass}>Caja Chica</label>
          <div className="relative">
            <Banknote className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
            <input id="cash-petty" type="number" step="0.01" min="0" required value={petty}
              onChange={e => setPetty(e.target.value)} className={moneyInputClass} />
          </div>
        </div>
        <button type="submit" disabled={saving} className="w-full bg-primary-600 text-white font-black py-4 rounded-2xl hover:bg-primary-700 transition-all uppercase text-[10px] tracking-widest shadow-xl shadow-primary-500/20 disabled:opacity-50">
          {saving ? <Loader2 className="animate-spin mx-auto" size={20} /> : 'Guardar'}
        </button>
      </form>
    </CashModal>
  );
};
