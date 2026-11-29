import { FileText } from 'lucide-react';
import { MOVEMENT_TYPES, money } from './movementTypes';
import type { CashMovement } from '../../types';

interface MovementsListProps {
  movements: CashMovement[];
  /** Si se pasa, el estado vacío muestra el enlace para registrar un movimiento. */
  onAdd?: () => void;
}

export const MovementsList = ({ movements, onAdd }: MovementsListProps) => (
  <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm">
    <h3 className="text-sm font-black uppercase tracking-widest text-slate-800 dark:text-white flex items-center gap-2 mb-6">
      <span className="w-2 h-2 bg-primary-600 rounded-full"></span>Movimientos del Día
    </h3>

    {movements.length === 0 ? (
      <div className="flex flex-col items-center justify-center h-64 text-slate-400 dark:text-slate-600 gap-3">
        <FileText size={40} strokeWidth={1} />
        <p className="font-medium text-sm">Sin movimientos registrados</p>
        {onAdd && (
          <button type="button" onClick={onAdd}
            className="mt-2 text-xs font-black text-primary-600 dark:text-primary-400 hover:underline uppercase tracking-widest">
            + Registrar Movimiento
          </button>
        )}
      </div>
    ) : (
      <ul className="flex flex-col gap-3 max-h-[500px] overflow-y-auto pr-1 custom-scrollbar">
        {movements.map(m => {
          const cfg = MOVEMENT_TYPES[m.type];
          const Icon = cfg.icon;
          const isPositive = m.type === 'income';
          return (
            <li key={m.id} className="flex items-center gap-4 p-4 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-100 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 transition-all">
              <div className={`p-2.5 rounded-xl ${cfg.bg}`}>
                <Icon size={18} className={cfg.color} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-slate-800 dark:text-slate-200 truncate">{m.description || cfg.label}</p>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">
                  {cfg.label} · {new Date(m.created_at).toLocaleTimeString('es-DO', { timeZone: 'America/Santo_Domingo', hour: '2-digit', minute: '2-digit' })}
                </p>
              </div>
              <span className={`text-base font-black ${cfg.color}`}>{isPositive ? '+' : '-'}${money(m.amount)}</span>
            </li>
          );
        })}
      </ul>
    )}
  </div>
);
