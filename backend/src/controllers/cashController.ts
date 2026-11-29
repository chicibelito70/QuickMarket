import type { Request, Response } from 'express';
import { z } from 'zod';
import { supabase } from '../lib/supabase';
import { badRequest } from '../lib/httpError';
import { parseInput } from '../lib/validation';

interface CashControl {
  id: string | null;
  opening_balance: number | string;
  petty_cash: number | string;
  status?: string | null;
  closed_at?: string | null;
  real_cash_total?: number | string | null;
  difference?: number | string | null;
}

interface CashMovement {
  id?: string;
  type: 'income' | 'expense' | 'withdrawal';
  amount: number | string;
  description?: string | null;
  created_at?: string;
}

const amount = z.coerce.number({ invalid_type_error: 'debe ser un número' }).finite().nonnegative();

const movementSchema = z.object({
  type: z.enum(['income', 'expense', 'withdrawal']),
  amount: amount.positive('debe ser mayor que 0'),
  description: z.string().trim().max(500).optional(),
});

const settingsSchema = z.object({
  opening_balance: amount.default(0),
  petty_cash: amount.default(0),
});

const closeShiftSchema = z.object({
  real_cash_total: amount,
});

/** Fecha de hoy en UTC (YYYY-MM-DD). */
const today = () => new Date().toISOString().split('T')[0];

const findTodayControl = async (date: string): Promise<CashControl | null> => {
  const { data, error } = await supabase.from('cash_control').select('*').eq('date', date).maybeSingle();
  if (error) throw error;
  return data as CashControl | null;
};

/** Suma de las ventas en efectivo del día (tarjeta y transferencia no entran en caja). */
const sumCashSales = async (date: string): Promise<number> => {
  const { data, error } = await supabase
    .from('sales')
    .select('total_amount')
    .eq('payment_method', 'cash')
    .gte('created_at', `${date}T00:00:00Z`)
    .lte('created_at', `${date}T23:59:59Z`);
  if (error) throw error;
  return ((data ?? []) as { total_amount: number | string | null }[])
    .reduce((acc, sale) => acc + Number(sale.total_amount || 0), 0);
};

const listMovements = async (cashControlId: string): Promise<CashMovement[]> => {
  const { data, error } = await supabase
    .from('cash_movements')
    .select('*')
    .eq('cash_control_id', cashControlId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as CashMovement[];
};

/** Ingresos suman; gastos y retiros restan. */
export const netOfMovements = (movements: Pick<CashMovement, 'type' | 'amount'>[]): number =>
  movements.reduce((acc, m) => acc + (m.type === 'income' ? Number(m.amount) : -Number(m.amount)), 0);

/** Estado de la caja del día con sus movimientos y el efectivo esperado. */
export const getCashStatus = async (_req: Request, res: Response) => {
  const date = today();
  const cashData: CashControl = (await findTodayControl(date)) ?? { id: null, opening_balance: 0, petty_cash: 0 };
  const totalCashSales = await sumCashSales(date);
  const movements = cashData.id ? await listMovements(cashData.id) : [];
  const netMovements = netOfMovements(movements);

  res.json({
    id: cashData.id,
    opening_balance: cashData.opening_balance,
    petty_cash: cashData.petty_cash,
    total_cash_sales: totalCashSales,
    movements,
    net_movements: netMovements,
    expected_cash_total: (Number(cashData.opening_balance) || 0) + totalCashSales + netMovements,
    status: cashData.status || 'open',
    closed_at: cashData.closed_at,
    real_cash_total: cashData.real_cash_total,
    difference: cashData.difference
  });
};

/** Registra un movimiento manual (ingreso, gasto o retiro) en la caja del día. */
export const addCashMovement = async (req: Request, res: Response) => {
  const { type, amount: value, description } = parseInput(movementSchema, req.body);
  const date = today();

  let cashData = await findTodayControl(date);
  if (!cashData) {
    const { data, error } = await supabase
      .from('cash_control')
      .insert({ date, opening_balance: 0, petty_cash: 0 })
      .select()
      .single();
    if (error) throw error;
    cashData = data as CashControl;
  }

  const { error } = await supabase
    .from('cash_movements')
    .insert({ cash_control_id: cashData.id, type, amount: value, description });
  if (error) throw error;

  res.status(201).json({ message: 'Movimiento registrado correctamente' });
};

/** Crea o actualiza el fondo inicial y la caja chica del día. */
export const updateCashSettings = async (req: Request, res: Response) => {
  const { opening_balance, petty_cash } = parseInput(settingsSchema, req.body);

  const { data, error } = await supabase
    .from('cash_control')
    .upsert({ date: today(), opening_balance, petty_cash })
    .select();
  if (error) throw error;

  res.json({ message: 'Caja actualizada correctamente', data });
};

/** Cierra el turno: guarda el efectivo contado y la diferencia contra lo esperado. */
export const closeShift = async (req: Request, res: Response) => {
  const { real_cash_total } = parseInput(closeShiftSchema, req.body);
  const date = today();

  const cashData = await findTodayControl(date);
  if (!cashData?.id) throw badRequest('No hay una caja abierta para hoy');

  const totalSales = await sumCashSales(date);
  const netMoves = netOfMovements(await listMovements(cashData.id));
  const expectedTotal = Number(cashData.opening_balance) + totalSales + netMoves;
  const difference = Math.round((real_cash_total - expectedTotal) * 100) / 100;

  const { error } = await supabase
    .from('cash_control')
    .update({
      status: 'closed',
      closed_at: new Date().toISOString(),
      real_cash_total,
      difference
    })
    .eq('id', cashData.id);
  if (error) throw error;

  res.json({ message: 'Turno cerrado existosamente', difference });
};
