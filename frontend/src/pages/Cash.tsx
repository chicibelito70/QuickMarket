import { useState, useEffect } from 'react';
import { Banknote, Settings, Plus, Loader2, ShoppingCart, RefreshCw, X } from 'lucide-react';
import { useCashStore } from '../store/useCashStore';
import { useAuthStore } from '../store/useAuthStore';
import { sumMovements } from '../services/cash';
import { toast } from '../store/useToastStore';
import { CashBreakdown } from '../components/cash/CashBreakdown';
import { MovementsList } from '../components/cash/MovementsList';
import { CashSettingsModal } from '../components/cash/CashSettingsModal';
import { MovementModal } from '../components/cash/MovementModal';
import { CloseShiftModal } from '../components/cash/CloseShiftModal';
import { money } from '../components/cash/movementTypes';

type OpenModal = 'settings' | 'movement' | 'close' | null;

const Cash = () => {
  const { cashStatus, isLoading, fetchCashStatus, updateCash, addMovement, closeShift } = useCashStore();
  const { profile } = useAuthStore();
  const isAdminOrSupervisor = profile?.role === 'admin' || profile?.role === 'supervisor';
  const [modal, setModal] = useState<OpenModal>(null);

  const today = new Date().toLocaleDateString('es-DO', { timeZone: 'America/Santo_Domingo', weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

  useEffect(() => {
    fetchCashStatus();
  }, [fetchCashStatus]);

  if (isLoading && !cashStatus) return (
    <div className="flex items-center justify-center min-h-[60vh]">
      <Loader2 className="animate-spin text-primary-600" size={48} />
    </div>
  );

  const isClosed = cashStatus?.status === 'closed';
  const expected = cashStatus?.expected_cash_total ?? 0;
  const opening = cashStatus?.opening_balance ?? 0;
  const petty = cashStatus?.petty_cash ?? 0;
  const cashSales = cashStatus?.total_cash_sales ?? 0;
  const movements = cashStatus?.movements ?? [];
  const difference = cashStatus?.difference ?? 0;

  return (
    <div className="p-4 lg:p-8 flex flex-col gap-8">
      {/* Encabezado */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="flex items-center gap-4">
          <div>
            <h1 className="text-3xl font-black text-slate-900 dark:text-white tracking-tight uppercase">Caja</h1>
            <p className="text-slate-500 dark:text-slate-400 font-medium italic capitalize">{today}</p>
          </div>
          {isClosed && (
            <div className="px-3 py-1 bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400 rounded-full text-[10px] font-black uppercase tracking-widest flex items-center gap-1.5 border border-red-200 dark:border-red-800">
              <X size={14} /> Turno Cerrado
            </div>
          )}
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            aria-label="Actualizar"
            onClick={fetchCashStatus}
            className="p-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-500 hover:text-primary-600 transition-all shadow-sm"
          ><RefreshCw size={18} className={isLoading ? 'animate-spin' : ''} /></button>

          {!isClosed && isAdminOrSupervisor && (
            <>
              <button type="button" onClick={() => setModal('settings')}
                className="flex items-center gap-2 px-4 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-600 dark:text-slate-300 hover:border-primary-500 transition-all shadow-sm font-bold text-sm"
              ><Settings size={16} /> Inicializar Caja</button>

              <button type="button" onClick={() => setModal('movement')}
                className="flex items-center gap-2 px-4 py-2.5 bg-primary-600 text-white rounded-xl font-bold text-sm hover:bg-primary-700 transition-all shadow-lg shadow-primary-500/20"
              ><Plus size={16} /> Movimiento</button>

              <button type="button" onClick={() => setModal('close')}
                className="flex items-center gap-2 px-4 py-2.5 bg-red-600 text-white rounded-xl font-bold text-sm hover:bg-red-700 transition-all shadow-lg shadow-red-500/20"
              ><X size={16} /> Cerrar Turno</button>
            </>
          )}

          {isClosed && isAdminOrSupervisor && (
            <button type="button" onClick={() => setModal('settings')}
              className="flex items-center gap-2 px-4 py-2.5 bg-emerald-600 text-white rounded-xl hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-500/20 font-bold text-sm"
            ><Plus size={16} /> Abrir Turno</button>
          )}
        </div>
      </div>

      {/* Indicadores */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="col-span-2 lg:col-span-1 bg-slate-900 text-white p-6 rounded-3xl flex flex-col gap-2 relative overflow-hidden shadow-2xl shadow-slate-900/20">
          <div className="absolute top-0 right-0 w-40 h-40 bg-emerald-600/10 rounded-full -mr-20 -mt-20" />
          <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Balance Esperado (Sistema)</p>
          <p className="text-4xl font-black tracking-tighter text-white relative z-10">${money(expected)}</p>
          <div className="flex items-center gap-2 mt-1">
            <span className={`w-2 h-2 rounded-full animate-pulse ${isClosed ? 'bg-red-500' : 'bg-emerald-400'}`}></span>
            <span className="text-[10px] font-bold text-slate-400 uppercase">{isClosed ? 'Turno Cerrado' : 'Turno Abierto / En Curso'}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Ventas Efectivo Hoy</span>
            <div className="p-2 bg-emerald-50 dark:bg-emerald-900/20 rounded-lg"><ShoppingCart size={16} className="text-emerald-600 dark:text-emerald-400" /></div>
          </div>
          <p className="text-2xl font-black text-slate-800 dark:text-white tracking-tight">${money(cashSales)}</p>
          <p className="text-[10px] text-slate-400">Solo cobros en efectivo</p>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Fondo de Apertura</span>
            <div className="p-2 bg-blue-50 dark:bg-blue-900/20 rounded-lg"><Banknote size={16} className="text-blue-600 dark:text-blue-400" /></div>
          </div>
          <p className="text-2xl font-black text-slate-800 dark:text-white tracking-tight">${money(opening)}</p>
          <p className="text-[10px] text-slate-400">Menudo inicial registrado</p>
        </div>
      </div>

      {isClosed && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="bg-slate-800 text-white p-5 rounded-2xl border border-slate-700 shadow-sm flex flex-col gap-3">
            <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Diferencia de Arqueo</span>
            <p className={`text-3xl font-black ${difference >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
              {difference >= 0 ? '+' : '-'}${money(Math.abs(difference))}
            </p>
            <p className="text-xs text-slate-400">Basado en arqueo de: ${money(cashStatus?.real_cash_total ?? 0)}</p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <CashBreakdown
          cashSales={cashSales}
          opening={opening}
          petty={petty}
          incomes={sumMovements(movements, 'income')}
          expenses={sumMovements(movements, 'expense')}
          withdrawals={sumMovements(movements, 'withdrawal')}
          expected={expected}
        />
        <MovementsList movements={movements} onAdd={!isClosed && isAdminOrSupervisor ? () => setModal('movement') : undefined} />
      </div>

      {modal === 'settings' && (
        <CashSettingsModal
          initialOpening={opening}
          initialPetty={petty}
          onSave={async (o, p) => { await updateCash(o, p); toast.success('Caja actualizada correctamente'); }}
          onClose={() => setModal(null)}
        />
      )}
      {modal === 'movement' && (
        <MovementModal
          onSave={async (type, amount, description) => { await addMovement(type, amount, description); toast.success('Movimiento registrado'); }}
          onClose={() => setModal(null)}
        />
      )}
      {modal === 'close' && (
        <CloseShiftModal
          expected={expected}
          onConfirm={async (realCash) => {
            await closeShift(realCash);
            const diff = realCash - expected;
            if (Math.abs(diff) < 0.01) {
              toast.success('Turno cerrado: caja cuadrada.');
            } else if (diff > 0) {
              toast.success(`Turno cerrado: sobrante de $${money(diff)}.`);
            } else {
              toast.error(`Turno cerrado: faltante de $${money(Math.abs(diff))}.`);
            }
          }}
          onClose={() => setModal(null)}
        />
      )}
    </div>
  );
};

export default Cash;
