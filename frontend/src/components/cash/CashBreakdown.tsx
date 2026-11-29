import { TrendingUp, DollarSign, CreditCard, ArrowUpCircle, ArrowDownCircle, Banknote, type LucideIcon } from 'lucide-react';
import { money } from './movementTypes';

interface CashBreakdownProps {
  cashSales: number;
  opening: number;
  petty: number;
  incomes: number;
  expenses: number;
  withdrawals: number;
  expected: number;
}

interface RowProps {
  icon: LucideIcon;
  iconClass: string;
  label: string;
  hint?: string;
  amount: number;
  sign: '+' | '-';
  amountClass: string;
}

const Row = ({ icon: Icon, iconClass, label, hint, amount, sign, amountClass }: RowProps) => (
  <div className="flex justify-between items-center pb-4 border-b border-slate-100 dark:border-slate-800 last:border-0 last:pb-0">
    <div className="flex items-center gap-3">
      <div className={`p-2 rounded-lg ${iconClass}`}><Icon size={16} /></div>
      <div>
        <p className="text-xs font-bold text-slate-700 dark:text-slate-300">{label}</p>
        {hint && <p className="text-[10px] text-slate-400">{hint}</p>}
      </div>
    </div>
    <span className={`font-black ${amountClass}`}>{sign}${money(amount)}</span>
  </div>
);

/** Desglose del día: de dónde sale el efectivo esperado. */
export const CashBreakdown = ({ cashSales, opening, petty, incomes, expenses, withdrawals, expected }: CashBreakdownProps) => (
  <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm flex flex-col gap-6">
    <h3 className="text-sm font-black uppercase tracking-widest text-slate-800 dark:text-white flex items-center gap-2">
      <span className="w-2 h-2 bg-primary-600 rounded-full"></span>Desglose del Día
    </h3>
    <div className="flex flex-col gap-4">
      <Row icon={TrendingUp} iconClass="bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600" label="Ventas Efectivo" hint="Cobros del día"
        amount={cashSales} sign="+" amountClass="text-emerald-600 dark:text-emerald-400" />
      <Row icon={DollarSign} iconClass="bg-blue-50 dark:bg-blue-900/20 text-blue-600" label="Fondo Apertura" hint="Caja inicial"
        amount={opening} sign="+" amountClass="text-slate-700 dark:text-slate-300" />
      <Row icon={CreditCard} iconClass="bg-purple-50 dark:bg-purple-900/20 text-purple-600" label="Caja Chica" hint="Fondo para gastos"
        amount={petty} sign="+" amountClass="text-slate-700 dark:text-slate-300" />
      {incomes > 0 && (
        <Row icon={ArrowUpCircle} iconClass="bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600" label="Ingresos Extra"
          amount={incomes} sign="+" amountClass="text-emerald-600 dark:text-emerald-400" />
      )}
      {expenses > 0 && (
        <Row icon={ArrowDownCircle} iconClass="bg-red-50 dark:bg-red-900/20 text-red-600" label="Gastos"
          amount={expenses} sign="-" amountClass="text-red-600 dark:text-red-400" />
      )}
      {withdrawals > 0 && (
        <Row icon={Banknote} iconClass="bg-amber-50 dark:bg-amber-900/20 text-amber-600" label="Retiros"
          amount={withdrawals} sign="-" amountClass="text-amber-600 dark:text-amber-400" />
      )}
    </div>

    <div className="bg-slate-50 dark:bg-slate-800 p-4 rounded-2xl flex justify-between items-center border border-slate-100 dark:border-slate-700">
      <span className="text-xs font-black uppercase tracking-widest text-primary-600 dark:text-primary-400">Total en Caja</span>
      <span className="text-xl font-black text-slate-900 dark:text-white">${money(expected)}</span>
    </div>
  </div>
);
