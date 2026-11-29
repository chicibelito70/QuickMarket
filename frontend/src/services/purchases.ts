import { api } from '../lib/api';
import { supabase } from '../lib/supabase';
import type { CreatePurchasePayload, PricePoint, Purchase } from '../types';

export const RECEIPTS_BUCKET = 'receipts';

export const listPurchases = async (): Promise<Purchase[]> => {
  const { data } = await api.get<Purchase[]>('/api/purchases');
  return (data ?? []).map(p => ({
    ...p,
    total_cost: Number(p.total_cost),
    purchase_items: (p.purchase_items ?? []).map(i => ({
      ...i,
      quantity: Number(i.quantity),
      unit_cost: Number(i.unit_cost),
      total_cost: Number(i.total_cost),
    })),
  }));
};

export const createPurchase = async (payload: CreatePurchasePayload): Promise<{ purchaseId: string }> => {
  const { data } = await api.post<{ purchaseId: string }>('/api/purchases', payload);
  return data;
};

export const getPriceHistory = async (productId: string): Promise<PricePoint[]> => {
  const { data } = await api.get<PricePoint[]>(`/api/purchases/product/${encodeURIComponent(productId)}/history`);
  return data ?? [];
};

/** Nombre único para el archivo, conservando la extensión original. */
export const buildReceiptFileName = (file: Pick<File, 'name'>, now = Date.now(), random = Math.random()): string => {
  const ext = file.name.includes('.') ? file.name.split('.').pop()!.toLowerCase().replace(/[^a-z0-9]/g, '') : '';
  const suffix = random.toString(36).substring(2, 9);
  return `${now}_${suffix}${ext ? `.${ext}` : ''}`;
};

/** Sube la foto del comprobante a Storage y devuelve su URL pública. */
export const uploadReceipt = async (file: File): Promise<string> => {
  const fileName = buildReceiptFileName(file);
  const { error } = await supabase.storage.from(RECEIPTS_BUCKET).upload(fileName, file);
  if (error) throw error;
  const { data } = supabase.storage.from(RECEIPTS_BUCKET).getPublicUrl(fileName);
  return data.publicUrl;
};
