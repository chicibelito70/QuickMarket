import React from 'react';
import { X, AlertTriangle } from 'lucide-react';

interface CashModalProps {
  title: string;
  subtitle: string;
  onClose: () => void;
  error?: string | null;
  children: React.ReactNode;
}

/** Contenedor común de los modales de caja: fondo, botón de cerrar, título y error. */
export const CashModal = ({ title, subtitle, onClose, error, children }: CashModalProps) => (
  <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm" onClick={onClose}>
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="bg-white dark:bg-slate-900 w-full max-w-sm rounded-3xl p-8 flex flex-col gap-6 shadow-2xl border border-slate-200 dark:border-slate-800 relative"
      onClick={e => e.stopPropagation()}
    >
      <button type="button" aria-label="Cerrar" onClick={onClose} className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 z-10"><X size={20} /></button>
      <div className="text-center">
        <h2 className="text-xl font-black text-slate-800 dark:text-white uppercase tracking-tighter">{title}</h2>
        <p className="text-slate-500 text-xs font-medium mt-1">{subtitle}</p>
      </div>
      {error && (
        <div role="alert" className="p-3 bg-red-50 text-red-600 rounded-xl flex items-center gap-2 text-sm font-bold border border-red-100 dark:bg-red-950/20 dark:text-red-400 dark:border-red-900/30">
          <AlertTriangle size={16} className="shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {children}
    </div>
  </div>
);

export const moneyInputClass =
  'w-full pl-12 pr-4 py-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-primary-500 font-bold';

export const fieldLabelClass = 'text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1';
