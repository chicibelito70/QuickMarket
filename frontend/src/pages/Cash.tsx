import React, { useState, useEffect } from 'react';
import {
  Banknote, TrendingUp, TrendingDown, ArrowDownCircle, ArrowUpCircle,
  Settings, Plus, Loader2, AlertTriangle, ShoppingCart, CreditCard,
  RefreshCw, X, DollarSign, FileText
} from 'lucide-react';
import { supabase } from '../lib/supabase';

import { useCashStore } from '../store/useCashStore';

import { useAuthStore } from '../store/useAuthStore';


const API_URL = import.meta.env.VITE_API_URL ||
  `${window.location.protocol}//${window.location.hostname}:3000`;

const getAuthHeaders = async () => {
  const { data: { session } } = await supabase.auth.getSession();
  return {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${session?.access_token}`
  };
};

const Cash = () => {
  const { cashStatus, isLoading: loading, fetchCashStatus, updateCash, addMovement, closeShift } = useCashStore();
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showMovementModal, setShowMovementModal] = useState(false);
  const [movType, setMovType] = useState<'income' | 'expense' | 'withdrawal'>('expense');
  const [showCloseModal, setShowCloseModal] = useState(false);
  const [closeForm, setCloseForm] = useState({ real_cash: '' });
  const [settingsForm, setSettingsForm] = useState({ opening_balance: '0', petty_cash: '0' });
  const [movForm, setMovForm] = useState({ amount: '', description: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const today = new Date().toLocaleDateString('es-DO', { timeZone: 'America/Santo_Domingo', weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

  useEffect(() => { 
    fetchCashStatus(); 
  }, []);

  useEffect(() => {
    if (cashStatus) {
      setSettingsForm({
        opening_balance: cashStatus.opening_balance.toString(),
        petty_cash: cashStatus.petty_cash.toString()
      });
      setCloseForm({ real_cash: cashStatus.real_cash_total?.toString() || '' });
    }
  }, [cashStatus]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {

      await updateCash(parseFloat(settingsForm.opening_balance), parseFloat(settingsForm.petty_cash));
      setShowSettingsModal(false);

      const headers = await getAuthHeaders();
      const res = await fetch(`${API_URL}/api/cash/update`, {
        method: 'POST', headers,
        body: JSON.stringify(settingsForm)
      });
      if (!res.ok) {
        const result = await res.json().catch(() => ({}));
        throw new Error(result.error || result.message || 'Error al actualizar la caja');
      }
      setShowSettingsModal(false);
      fetchCash();
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Error de conexión');

    } finally { setSaving(false); }
  };

  const handleAddMovement = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {

      await addMovement(movType, parseFloat(movForm.amount), movForm.description);
      setShowMovementModal(false);
      setMovForm({ amount: '', description: '' });
    } finally { setSaving(false); }
  };

  const handleCloseShift = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!window.confirm('¿Estás seguro de que deseas cerrar el turno? Una vez cerrado no se podrán registrar más movimientos.')) return;
    setSaving(true);
    try {
      await closeShift(parseFloat(closeForm.real_cash));
      setShowCloseModal(false);

      const headers = await getAuthHeaders();
      const res = await fetch(`${API_URL}/api/cash/move`, {
        method: 'POST', headers,
        body: JSON.stringify({ type: movType, amount: movForm.amount, description: movForm.description })
      });
      if (!res.ok) {
        const result = await res.json().catch(() => ({}));
        throw new Error(result.error || result.message || 'Error al registrar el movimiento');
      }
      setShowMovementModal(false);
      setMovForm({ amount: '', description: '' });
      fetchCash();
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Error de conexión');

    } finally { setSaving(false); }
  };

  const movTypeLabels: Record<string, { label: string; color: string; icon: any }> = {
    income:     { label: 'Ingreso Extra',  color: 'text-emerald-600 dark:text-emerald-400', icon: ArrowUpCircle },
    expense:    { label: 'Gasto',          color: 'text-red-600 dark:text-red-400',         icon: ArrowDownCircle },
    withdrawal: { label: 'Retiro',         color: 'text-amber-600 dark:text-amber-400',     icon: Banknote }
  };

  const { profile } = useAuthStore();
  const isAdminOrSupervisor = profile?.role === 'admin' || profile?.role === 'supervisor';

  if (loading) return (
    <div className="flex items-center justify-center min-h-[60vh]">
      <Loader2 className="animate-spin text-primary-600" size={48} />
    </div>
  );

  const isClosed  = cashStatus?.status === 'closed';
  const expected  = Number(cashStatus?.expected_cash_total || 0);
  const opening   = Number(cashStatus?.opening_balance || 0);
  const petty     = Number(cashStatus?.petty_cash || 0);
  const cashSales = Number(cashStatus?.total_cash_sales || 0);
  const movements = cashStatus?.movements || [];

  const totalExpenses = movements
    .filter((m: any) => m.type === 'expense')
    .reduce((acc: number, curr: any) => acc + Number(curr.amount), 0);
  
  const totalIncomes = movements
    .filter((m: any) => m.type === 'income')
    .reduce((acc: number, curr: any) => acc + Number(curr.amount), 0);

  const totalWithdrawals = movements
    .filter((m: any) => m.type === 'withdrawal')
    .reduce((acc: number, curr: any) => acc + Number(curr.amount), 0);

  return (
    <div className="p-4 lg:p-8 flex flex-col gap-8">
      {/* Header */}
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

          {!isClosed && (
            <>
              <button
                onClick={fetchCashStatus}
                className="p-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-500 hover:text-primary-600 transition-all shadow-sm"
              ><RefreshCw size={18} /></button>
              <button
                onClick={() => setShowSettingsModal(true)}
                className="flex items-center gap-2 px-4 py-2.5 bg-emerald-600 text-white rounded-xl hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-500/20 font-bold text-sm"
              ><Plus size={16} /> Abrir Turno</button>

          <button
            onClick={fetchCash}
            className="p-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-500 hover:text-primary-600 transition-all shadow-sm"
          ><RefreshCw size={18} /></button>
          
          {isAdminOrSupervisor && (
            <>
              <button
                onClick={() => setShowSettingsModal(true)}
                className="flex items-center gap-2 px-4 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-600 dark:text-slate-300 hover:border-primary-500 transition-all shadow-sm font-bold text-sm"
              ><Settings size={16} /> Inicializar Caja</button>

              <button
                onClick={() => setShowMovementModal(true)}
                className="flex items-center gap-2 px-4 py-2.5 bg-primary-600 text-white rounded-xl font-bold text-sm hover:bg-primary-700 transition-all shadow-lg shadow-primary-500/20"
              ><Plus size={16} /> Movimiento</button>

              <button
                onClick={() => setShowCloseModal(true)}
                className="flex items-center gap-2 px-4 py-2.5 bg-red-600 text-white rounded-xl font-bold text-sm hover:bg-red-700 transition-all shadow-lg shadow-red-500/20"
              ><X size={16} /> Cerrar Turno</button>
            </>
          )}
          {isClosed && (
            <button
              onClick={fetchCashStatus}
              className="flex items-center gap-2 px-4 py-2.5 bg-slate-800 text-white rounded-xl font-bold text-sm hover:bg-slate-900 transition-all"
            ><RefreshCw size={16} /> Ver Resumen</button>
          )}

            </>
          )}

        </div>
      </div>

      {/* KPI Cards */}

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="col-span-2 lg:col-span-1 bg-slate-900 text-white p-6 rounded-3xl flex flex-col gap-2 relative overflow-hidden shadow-2xl shadow-slate-900/20">
          <div className="absolute top-0 right-0 w-40 h-40 bg-emerald-600/10 rounded-full -mr-20 -mt-20" />
          <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Balance Esperado (Sistema)</p>
          <p className="text-4xl font-black tracking-tighter text-white relative z-10">${expected.toLocaleString('en-US', { minimumFractionDigits: 2 })}</p>
          <div className="flex items-center gap-2 mt-1">
            <span className={`w-2 h-2 rounded-full animate-pulse ${isClosed ? 'bg-red-500' : 'bg-emerald-400'}`}></span>
            <span className="text-[10px] font-bold text-slate-400 uppercase">{isClosed ? 'Turno Cerrado' : 'Turno Abierto / En Curso'}</span>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="col-span-2 bg-slate-900 text-white p-6 rounded-3xl flex flex-col gap-2 relative overflow-hidden shadow-2xl shadow-slate-900/20">
          <div className="absolute top-0 right-0 w-40 h-40 bg-primary-600/10 rounded-full -mr-20 -mt-20" />
          <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">
            {isAdminOrSupervisor ? 'Debe Haber en Caja' : 'Estatus de Caja'}
          </p>
          <p className="text-4xl font-black tracking-tighter text-white relative z-10">
            {isAdminOrSupervisor 
              ? `$${expected.toLocaleString('en-US', { minimumFractionDigits: 2 })}`
              : 'PROTEGIDO'
            }
          </p>
          <div className="flex items-center gap-2 mt-1">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
            <span className="text-[10px] font-bold text-slate-400 uppercase">
              {isAdminOrSupervisor ? 'Balance actualizado' : 'Terminal en línea'}
            </span>

          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Ventas Efectivo Hoy</span>
            <div className="p-2 bg-emerald-50 dark:bg-emerald-900/20 rounded-lg"><ShoppingCart size={16} className="text-emerald-600 dark:text-emerald-400" /></div>
          </div>
          <p className="text-2xl font-black text-slate-800 dark:text-white tracking-tight">${cashSales.toLocaleString('en-US', { minimumFractionDigits: 2 })}</p>
          <p className="text-[10px] text-slate-400">Solo cobros en cash</p>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Fondo de Apertura</span>
            <div className="p-2 bg-blue-50 dark:bg-blue-900/20 rounded-lg"><Banknote size={16} className="text-blue-600 dark:text-blue-400" /></div>
          </div>
          <p className="text-2xl font-black text-slate-800 dark:text-white tracking-tight">${opening.toLocaleString('en-US', { minimumFractionDigits: 2 })}</p>
          <p className="text-[10px] text-slate-400">Menudo inicial registrado</p>
        </div>
      </div>

      {isClosed && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="bg-slate-800 text-white p-5 rounded-2xl border border-slate-700 shadow-sm flex flex-col gap-3">
             <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Diferencia de Arqueo</span>
             <p className={`text-3xl font-black ${ (cashStatus.difference || 0) >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                { (cashStatus.difference || 0) >= 0 ? '+' : '' }${ (cashStatus.difference || 0).toLocaleString() }
             </p>
             <p className="text-xs text-slate-400">Basado en arqueo de: ${(cashStatus.real_cash_total || 0).toLocaleString()}</p>
          </div>
        </div>
      )}

      {/* Breakdown + Movements */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* Desglose */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm flex flex-col gap-6">
          <h3 className="text-sm font-black uppercase tracking-widest text-slate-800 dark:text-white flex items-center gap-2">
            <span className="w-2 h-2 bg-primary-600 rounded-full"></span>Desglose del Día
          </h3>
          <div className="flex flex-col gap-4">
            <div className="flex justify-between items-center pb-4 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-emerald-50 dark:bg-emerald-900/20 rounded-lg"><TrendingUp size={16} className="text-emerald-600" /></div>
                <div>
                  <p className="text-xs font-bold text-slate-700 dark:text-slate-300">Ventas Efectivo</p>
                  <p className="text-[10px] text-slate-400">Cobros del día</p>
                </div>
              </div>
              <span className="font-black text-emerald-600 dark:text-emerald-400">+${cashSales.toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
            </div>
            <div className="flex justify-between items-center pb-4 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-blue-50 dark:bg-blue-900/20 rounded-lg"><DollarSign size={16} className="text-blue-600" /></div>
                <div>
                  <p className="text-xs font-bold text-slate-700 dark:text-slate-300">Fondo Apertura</p>
                  <p className="text-[10px] text-slate-400">Caja inicial</p>
                </div>
              </div>
              <span className="font-black text-slate-700 dark:text-slate-300">+${opening.toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
            </div>
            <div className="flex justify-between items-center pb-4 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-purple-50 dark:bg-purple-900/20 rounded-lg"><CreditCard size={16} className="text-purple-600" /></div>
                <div>
                  <p className="text-xs font-bold text-slate-700 dark:text-slate-300">Caja Chica</p>
                  <p className="text-[10px] text-slate-400">Fondo para gastos</p>
                </div>
              </div>
              <span className="font-black text-slate-700 dark:text-slate-300">+${petty.toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
            </div>
            {totalIncomes > 0 && (
              <div className="flex justify-between items-center pb-4 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-emerald-50 dark:bg-emerald-900/20 rounded-lg"><ArrowUpCircle size={16} className="text-emerald-600" /></div>
                  <div>
                    <p className="text-xs font-bold text-slate-700 dark:text-slate-300">Ingresos Extra</p>
                  </div>
                </div>
                <span className="font-black text-emerald-600 dark:text-emerald-400">+${totalIncomes.toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
              </div>
            )}
            {totalExpenses > 0 && (
              <div className="flex justify-between items-center pb-4 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-red-50 dark:bg-red-900/20 rounded-lg"><ArrowDownCircle size={16} className="text-red-600" /></div>
                  <div>
                    <p className="text-xs font-bold text-slate-700 dark:text-slate-300">Gastos</p>
                  </div>
                </div>
                <span className="font-black text-red-600 dark:text-red-400">-${totalExpenses.toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
              </div>
            )}
            {totalWithdrawals > 0 && (
              <div className="flex justify-between items-center">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-amber-50 dark:bg-amber-900/20 rounded-lg"><Banknote size={16} className="text-amber-600" /></div>
                  <div>
                    <p className="text-xs font-bold text-slate-700 dark:text-slate-300">Retiros</p>
                  </div>
                </div>
                <span className="font-black text-amber-600 dark:text-amber-400">-${totalWithdrawals.toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
              </div>
            )}
          </div>

          {/* Total row */}
          <div className="bg-slate-50 dark:bg-slate-800 p-4 rounded-2xl flex justify-between items-center border border-slate-100 dark:border-slate-700">
            <span className="text-xs font-black uppercase tracking-widest text-primary-600 dark:text-primary-400">Total en Caja</span>
            <span className="text-xl font-black text-slate-900 dark:text-white">${expected.toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
          </div>
        </div>

        {/* Movements List */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm">
          <h3 className="text-sm font-black uppercase tracking-widest text-slate-800 dark:text-white flex items-center gap-2 mb-6">
            <span className="w-2 h-2 bg-primary-600 rounded-full"></span>Movimientos del Día
          </h3>

          {movements.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 text-slate-400 dark:text-slate-600 gap-3">
              <FileText size={40} strokeWidth={1} />
              <p className="font-medium text-sm">Sin movimientos registrados</p>
              <button
                onClick={() => setShowMovementModal(true)}
                className="mt-2 text-xs font-black text-primary-600 dark:text-primary-400 hover:underline uppercase tracking-widest"
              >+ Registrar Movimiento</button>
            </div>
          ) : (
            <div className="flex flex-col gap-3 max-h-[500px] overflow-y-auto pr-1 custom-scrollbar">
              {movements.map((m: any) => {
                const cfg = movTypeLabels[m.type];
                const Icon = cfg.icon;
                const isPositive = m.type === 'income';
                return (
                  <div key={m.id} className="flex items-center gap-4 p-4 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-100 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 transition-all">
                    <div className={`p-2.5 rounded-xl ${isPositive ? 'bg-emerald-100 dark:bg-emerald-900/30' : m.type === 'withdrawal' ? 'bg-amber-100 dark:bg-amber-900/30' : 'bg-red-100 dark:bg-red-900/30'}`}>
                      <Icon size={18} className={cfg.color} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-slate-800 dark:text-slate-200 truncate">{m.description || cfg.label}</p>
                      <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">{cfg.label} · {new Date(m.created_at).toLocaleTimeString('es-DO', { timeZone: 'America/Santo_Domingo', hour: '2-digit', minute: '2-digit' })}</p>
                    </div>
                    <span className={`text-base font-black ${cfg.color}`}>
                      {isPositive ? '+' : '-'}${Number(m.amount).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Settings Modal */}
      {showSettingsModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm" onClick={() => { setShowSettingsModal(false); setError(null); }}>
          <div className="bg-white dark:bg-slate-900 w-full max-w-sm rounded-3xl p-8 flex flex-col gap-6 shadow-2xl border border-slate-200 dark:border-slate-800 relative" onClick={e => e.stopPropagation()}>
            <button onClick={() => { setShowSettingsModal(false); setError(null); }} className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 z-10"><X size={20} /></button>
            <div className="text-center">
              <h2 className="text-xl font-black text-slate-800 dark:text-white uppercase tracking-tighter">Abrir Turno</h2>
              <p className="text-slate-500 text-xs font-medium mt-1">Configura los fondos del día de hoy.</p>
            </div>
            <form onSubmit={handleSaveSettings} className="flex flex-col gap-4">
              {error && (
                <div className="p-3 bg-red-50 text-red-600 rounded-xl flex items-center gap-2 text-sm font-bold border border-red-100 dark:bg-red-950/20 dark:text-red-400 dark:border-red-900/30">
                  <AlertTriangle size={16} className="shrink-0" />
                  <span>{error}</span>
                </div>
              )}
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Fondo de Apertura</label>
                <div className="relative">
                  <DollarSign className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                  <input type="number" step="0.01" required value={settingsForm.opening_balance}
                    onChange={e => setSettingsForm({ ...settingsForm, opening_balance: e.target.value })}
                    className="w-full pl-12 pr-4 py-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-primary-500 font-bold" />
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Caja Chica</label>
                <div className="relative">
                  <Banknote className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                  <input type="number" step="0.01" required value={settingsForm.petty_cash}
                    onChange={e => setSettingsForm({ ...settingsForm, petty_cash: e.target.value })}
                    className="w-full pl-12 pr-4 py-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-primary-500 font-bold" />
                </div>
              </div>
              <button type="submit" disabled={saving} className="w-full bg-primary-600 text-white font-black py-4 rounded-2xl hover:bg-primary-700 transition-all uppercase text-[10px] tracking-widest shadow-xl shadow-primary-500/20 disabled:opacity-50">
                {saving ? <Loader2 className="animate-spin mx-auto" size={20} /> : 'Guardar'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Movement Modal */}
      {showMovementModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm" onClick={() => { setShowMovementModal(false); setError(null); }}>
          <div className="bg-white dark:bg-slate-900 w-full max-w-sm rounded-3xl p-8 flex flex-col gap-6 shadow-2xl border border-slate-200 dark:border-slate-800 relative" onClick={e => e.stopPropagation()}>
            <button onClick={() => { setShowMovementModal(false); setError(null); }} className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 z-10"><X size={20} /></button>
            <div className="text-center">
              <h2 className="text-xl font-black text-slate-800 dark:text-white uppercase tracking-tighter">Nuevo Movimiento</h2>
              <p className="text-slate-500 text-xs font-medium mt-1">Registra un gasto, ingreso o retiro.</p>
            </div>
            {/* Type Selector */}
            <div className="grid grid-cols-3 gap-2">
              {(['expense', 'income', 'withdrawal'] as const).map(t => (
                <button key={t} type="button" onClick={() => setMovType(t)}
                  className={`py-2.5 rounded-xl font-black text-[10px] uppercase tracking-wide transition-all ${movType === t ? 'bg-slate-900 dark:bg-primary-600 text-white shadow-md' : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'}`}>
                  {movTypeLabels[t].label}
                </button>
              ))}
            </div>
            <form onSubmit={handleAddMovement} className="flex flex-col gap-4">
              {error && (
                <div className="p-3 bg-red-50 text-red-600 rounded-xl flex items-center gap-2 text-sm font-bold border border-red-100 dark:bg-red-950/20 dark:text-red-400 dark:border-red-900/30">
                  <AlertTriangle size={16} className="shrink-0" />
                  <span>{error}</span>
                </div>
              )}
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Monto</label>
                <div className="relative">
                  <DollarSign className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                  <input type="number" step="0.01" required min="0.01" value={movForm.amount}
                    onChange={e => setMovForm({ ...movForm, amount: e.target.value })}
                    className="w-full pl-12 pr-4 py-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-primary-500 font-bold"
                    placeholder="0.00" />
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Descripción</label>
                <input type="text" value={movForm.description}
                  onChange={e => setMovForm({ ...movForm, description: e.target.value })}
                  className="w-full px-4 py-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-primary-500 font-bold"
                  placeholder="Ej: Compra de botellón, retiro para banco..." />
              </div>
              <button type="submit" disabled={saving}
                className={`w-full text-white font-black py-4 rounded-2xl transition-all uppercase text-[10px] tracking-widest shadow-xl disabled:opacity-50 ${movType === 'income' ? 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-500/20' : movType === 'withdrawal' ? 'bg-amber-500 hover:bg-amber-600 shadow-amber-500/20' : 'bg-red-600 hover:bg-red-700 shadow-red-500/20'}`}>
                {saving ? <Loader2 className="animate-spin mx-auto" size={20} /> : `Registrar ${movTypeLabels[movType].label}`}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Close Shift Modal */}
      {showCloseModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm" onClick={() => setShowCloseModal(false)}>
          <div className="bg-white dark:bg-slate-900 w-full max-w-sm rounded-3xl p-8 flex flex-col gap-6 shadow-2xl border border-slate-200 dark:border-slate-800 relative" onClick={e => e.stopPropagation()}>
            <button onClick={() => setShowCloseModal(false)} className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 z-10"><X size={20} /></button>
            <div className="text-center">
              <h2 className="text-xl font-black text-slate-800 dark:text-white uppercase tracking-tighter">Cerrar Turno</h2>
              <p className="text-slate-500 text-xs font-medium mt-1">Ingresa el efectivo total contado en caja.</p>
            </div>
            
            <div className="bg-slate-50 dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700">
               <div className="flex justify-between items-center mb-1">
                 <span className="text-[10px] font-bold text-slate-400 uppercase">Monto Esperado</span>
                 <span className="text-sm font-black text-slate-800 dark:text-white">${expected.toLocaleString()}</span>
               </div>
               <p className="text-[9px] text-slate-400 leading-tight">Monto calculado (Ventas + Apertura + Movimientos).</p>
            </div>

            <form onSubmit={handleCloseShift} className="flex flex-col gap-4">
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Efectivo Físico Contado</label>
                <div className="relative">
                  <DollarSign className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                  <input type="number" step="0.01" required min="0" value={closeForm.real_cash}
                    onChange={e => setCloseForm({ ...closeForm, real_cash: e.target.value })}
                    className="w-full pl-12 pr-4 py-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-primary-500 font-bold"
                    placeholder="0.00" />
                </div>
              </div>

              {closeForm.real_cash && (
                <div className={`p-4 rounded-2xl border flex justify-between items-center ${
                  Number(closeForm.real_cash) - expected === 0 ? 'bg-emerald-50 border-emerald-100' : 'bg-amber-50 border-amber-100'
                }`}>
                  <span className="text-[10px] font-black uppercase text-slate-500">Diferencia:</span>
                  <span className={`text-sm font-black ${Number(closeForm.real_cash) - expected >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                    {Number(closeForm.real_cash) - expected >= 0 ? '+' : ''}{(Number(closeForm.real_cash) - expected).toLocaleString()}
                  </span>
                </div>
              )}

              <button type="submit" disabled={saving} className="w-full bg-red-600 text-white font-black py-4 rounded-2xl hover:bg-red-700 transition-all uppercase text-[10px] tracking-widest shadow-xl shadow-red-500/20">
                {saving ? <Loader2 className="animate-spin mx-auto" size={20} /> : 'Finalizar y Cerrar Turno'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Cash;
