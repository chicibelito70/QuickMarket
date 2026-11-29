import { CheckCircle2, AlertTriangle, Info, X } from 'lucide-react';
import { useToastStore, ToastType } from '../store/useToastStore';

const STYLES: Record<ToastType, string> = {
  success: 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200',
  error: 'bg-red-50 dark:bg-red-950/60 border-red-200 dark:border-red-800 text-red-700 dark:text-red-200',
  info: 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200',
};

const ICONS = { success: CheckCircle2, error: AlertTriangle, info: Info };

/** Muestra las notificaciones activas. Se monta una sola vez en App. */
export const Toaster = () => {
  const { toasts, dismiss } = useToastStore();

  return (
    <div className="fixed bottom-4 right-4 z-[100] flex flex-col gap-2 w-[calc(100%-2rem)] max-w-sm pointer-events-none">
      {toasts.map(t => {
        const Icon = ICONS[t.type];
        return (
          <div
            key={t.id}
            role={t.type === 'error' ? 'alert' : 'status'}
            className={`pointer-events-auto flex items-start gap-3 p-4 rounded-xl border shadow-xl text-sm font-medium animate-in fade-in slide-in-from-bottom-2 ${STYLES[t.type]}`}
          >
            <Icon size={18} className="shrink-0 mt-0.5" />
            <p className="flex-1 break-words">{t.message}</p>
            <button
              type="button"
              onClick={() => dismiss(t.id)}
              aria-label="Cerrar notificación"
              className="shrink-0 opacity-60 hover:opacity-100"
            >
              <X size={16} />
            </button>
          </div>
        );
      })}
    </div>
  );
};
