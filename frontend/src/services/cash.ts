import { api } from '../lib/api';
import type { CashMovement, CashMovementType, CashStatus } from '../types';

type Num = number | string | null | undefined;
const toNumber = (value: Num): number => {
  const n = typeof value === 'string' ? parseFloat(value) : value;
  return typeof n === 'number' && Number.isFinite(n) ? n : 0;
};
const toNullableNumber = (value: Num): number | null =>
  value === null || value === undefined || value === '' ? null : toNumber(value);

type CashStatusResponse = Omit<CashStatus, 'opening_balance' | 'petty_cash' | 'real_cash_total' | 'difference' | 'movements'> & {
  opening_balance: Num;
  petty_cash: Num;
  real_cash_total?: Num;
  difference?: Num;
  movements: (Omit<CashMovement, 'amount'> & { amount: Num })[];
};

/** Los DECIMAL de Postgres llegan como texto; aquí se convierten a número. */
export const normalizeCashStatus = (raw: CashStatusResponse): CashStatus => ({
  ...raw,
  opening_balance: toNumber(raw.opening_balance),
  petty_cash: toNumber(raw.petty_cash),
  total_cash_sales: toNumber(raw.total_cash_sales),
  expected_cash_total: toNumber(raw.expected_cash_total),
  net_movements: toNumber(raw.net_movements),
  real_cash_total: toNullableNumber(raw.real_cash_total),
  difference: toNullableNumber(raw.difference),
  movements: (raw.movements ?? []).map(m => ({ ...m, amount: toNumber(m.amount) })),
});

export const getCashStatus = async (): Promise<CashStatus> => {
  const { data } = await api.get<CashStatusResponse>('/api/cash/status', {
    headers: { 'Cache-Control': 'no-cache' },
  });
  return normalizeCashStatus(data);
};

export const updateCashSettings = async (input: { opening_balance: number; petty_cash: number }): Promise<void> => {
  await api.post('/api/cash/update', input);
};

export const addCashMovement = async (input: { type: CashMovementType; amount: number; description?: string }): Promise<void> => {
  await api.post('/api/cash/move', input);
};

export const closeCashShift = async (real_cash_total: number): Promise<{ difference: number }> => {
  const { data } = await api.post<{ difference: number }>('/api/cash/close-shift', { real_cash_total });
  return data;
};

/** Suma de los movimientos de un tipo. */
export const sumMovements = (movements: CashMovement[], type: CashMovementType): number =>
  movements.filter(m => m.type === type).reduce((acc, m) => acc + m.amount, 0);
