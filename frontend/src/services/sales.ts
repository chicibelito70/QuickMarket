import { api } from '../lib/api';
import { supabase } from '../lib/supabase';
import type { CreateSalePayload, Sale } from '../types';

type SaleRow = Omit<Sale, 'subtotal' | 'tax_amount' | 'total_amount'> & {
  subtotal: number | string | null;
  tax_amount: number | string | null;
  total_amount: number | string | null;
};

const toNumber = (value: number | string | null | undefined): number => {
  const n = typeof value === 'string' ? parseFloat(value) : value;
  return typeof n === 'number' && Number.isFinite(n) ? n : 0;
};

const normalizeSale = (row: SaleRow): Sale => ({
  ...row,
  subtotal: toNumber(row.subtotal),
  tax_amount: toNumber(row.tax_amount),
  total_amount: toNumber(row.total_amount),
});

export interface CreateSaleResponse {
  message: string;
  saleId: string;
}

/** Registra una venta en el backend. El usuario se toma del token. */
export const createSale = async (payload: CreateSalePayload): Promise<CreateSaleResponse> => {
  const { data } = await api.post<CreateSaleResponse>('/api/sales', payload);
  return data;
};

/** Ventas en un rango de fechas (YYYY-MM-DD, ambos inclusive), de la más reciente a la más antigua. */
export const listSales = async (range: { from?: string; to?: string } = {}): Promise<Sale[]> => {
  let query = supabase.from('sales').select('*');
  if (range.from) query = query.gte('created_at', `${range.from}T00:00:00`);
  if (range.to) query = query.lte('created_at', `${range.to}T23:59:59`);
  const { data, error } = await query.order('created_at', { ascending: false });
  if (error) throw error;
  return ((data ?? []) as SaleRow[]).map(normalizeSale);
};
