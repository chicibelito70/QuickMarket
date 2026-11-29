import { api } from '../lib/api';
import { supabase } from '../lib/supabase';
import type { CreateSalePayload, InvoiceType, Sale, SaleDetail, SaleItem } from '../types';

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

/** Respuesta de `POST /api/sales`, con los montos que calculó y registró el servidor. */
export interface CreateSaleResponse {
  message: string;
  saleId: string;
  /** NCF o folio consecutivo asignado por la base de datos. */
  ncf: string;
  invoiceType: InvoiceType;
  subtotal: number;
  tax: number;
  total: number;
}

/** Registra una venta en el backend. El usuario se toma del token. */
export const createSale = async (payload: CreateSalePayload): Promise<CreateSaleResponse> => {
  const { data } = await api.post<CreateSaleResponse>('/api/sales', payload);
  return data;
};

type DateRange = { from?: string; to?: string };

const salesQuery = (columns: string, range: DateRange) => {
  let query = supabase.from('sales').select(columns);
  if (range.from) query = query.gte('created_at', `${range.from}T00:00:00`);
  if (range.to) query = query.lte('created_at', `${range.to}T23:59:59`);
  return query.order('created_at', { ascending: false });
};

/** Ventas en un rango de fechas (YYYY-MM-DD, ambos inclusive), de la más reciente a la más antigua. */
export const listSales = async (range: DateRange = {}): Promise<Sale[]> => {
  const { data, error } = await salesQuery('*', range);
  if (error) throw error;
  return ((data ?? []) as unknown as SaleRow[]).map(normalizeSale);
};

type SaleDetailRow = SaleRow & {
  profiles: SaleDetail['profiles'];
  sale_items: (Omit<SaleItem, 'quantity' | 'unit_price' | 'total_price'> & {
    quantity: number | string;
    unit_price: number | string;
    total_price: number | string;
  })[] | null;
};

/** Igual que `listSales`, pero con el nombre del cajero y las líneas de cada venta. */
export const listSalesWithDetails = async (range: DateRange = {}): Promise<SaleDetail[]> => {
  const { data, error } = await salesQuery('*, profiles(full_name), sale_items(*, products(name, sku))', range);
  if (error) throw error;
  return ((data ?? []) as unknown as SaleDetailRow[]).map(row => ({
    ...normalizeSale(row),
    profiles: row.profiles ?? null,
    sale_items: (row.sale_items ?? []).map(item => ({
      ...item,
      quantity: toNumber(item.quantity),
      unit_price: toNumber(item.unit_price),
      total_price: toNumber(item.total_price),
    })),
  }));
};
