import type { ReactNode } from 'react';
import { X } from 'lucide-react';

interface DetailModalProps {
  label: string;
  onClose: () => void;
  header: ReactNode;
  children: ReactNode;
}

/** Modal de detalle de los reportes: encabezado fijo y cuerpo con scroll. */
export const DetailModal = ({ label, onClose, header, children }: DetailModalProps) => (
  <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm" onClick={onClose}>
    <div role="dialog" aria-modal="true" aria-label={label}
      className="bg-white dark:bg-slate-900 w-full max-w-2xl max-h-[85vh] flex flex-col rounded-3xl overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-800 relative"
      onClick={e => e.stopPropagation()}>
      <button type="button" aria-label="Cerrar" onClick={onClose} className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 dark:hover:text-white z-10 bg-slate-100 dark:bg-slate-800 rounded-full p-2"><X size={20} /></button>
      <div className="p-6 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/50">{header}</div>
      <div className="flex-1 overflow-y-auto p-6 bg-white dark:bg-slate-900">{children}</div>
    </div>
  </div>
);
