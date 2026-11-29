import { ArrowDownCircle, ArrowUpCircle, Banknote, type LucideIcon } from 'lucide-react';
import type { CashMovementType } from '../../types';

export const MOVEMENT_TYPES: Record<CashMovementType, { label: string; color: string; bg: string; button: string; icon: LucideIcon }> = {
  income: {
    label: 'Ingreso Extra',
    color: 'text-emerald-600 dark:text-emerald-400',
    bg: 'bg-emerald-100 dark:bg-emerald-900/30',
    button: 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-500/20',
    icon: ArrowUpCircle,
  },
  expense: {
    label: 'Gasto',
    color: 'text-red-600 dark:text-red-400',
    bg: 'bg-red-100 dark:bg-red-900/30',
    button: 'bg-red-600 hover:bg-red-700 shadow-red-500/20',
    icon: ArrowDownCircle,
  },
  withdrawal: {
    label: 'Retiro',
    color: 'text-amber-600 dark:text-amber-400',
    bg: 'bg-amber-100 dark:bg-amber-900/30',
    button: 'bg-amber-500 hover:bg-amber-600 shadow-amber-500/20',
    icon: Banknote,
  },
};

/** Formato de moneda usado en la caja: 1,234.50 */
export const money = (value: number) => value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
