import type { Request, Response } from 'express';
import { supabase } from '../lib/supabase';
import { unauthorized } from '../lib/httpError';
import { mapBusinessError } from '../lib/dbErrors';
import { parseInput } from '../lib/validation';
import { createPurchaseSchema } from '../schemas/transactionSchemas';

interface PriceHistoryRow {
  unit_cost: number | string;
  created_at: string;
  purchases: { supplier_name: string | null } | { supplier_name: string | null }[] | null;
}

/** Registra una compra con la función SQL `create_purchase` (suma stock y actualiza precio). */
export const createPurchase = async (req: Request, res: Response) => {
  const { supplier_name, items, total_cost, receipt_url } = parseInput(createPurchaseSchema, req.body);

  const userId = req.user?.id;
  if (!userId) throw unauthorized('Usuario no autenticado.');

  const purchaseItems = items.map((item) => ({
    product_id: item.product_id,
    quantity: item.quantity,
    unit_cost: item.unit_cost,
    total_cost: parseFloat((item.quantity * item.unit_cost).toFixed(2)),
    new_selling_price: item.new_selling_price ?? null,
  }));

  const { data, error } = await supabase.rpc('create_purchase', {
    p_user_id: userId,
    p_supplier_name: supplier_name,
    p_items: purchaseItems,
    p_total_cost: total_cost,
    p_receipt_url: receipt_url ?? null,
  });

  if (error) throw mapBusinessError(error);

  res.status(201).json({ message: 'Compra registrada con éxito y stock actualizado', purchaseId: data });
};

/** Historial de compras con sus productos. */
export const getPurchases = async (_req: Request, res: Response) => {
  const { data, error } = await supabase
    .from('purchases')
    .select(`
      *,
      purchase_items(
        *,
        products(name, sku)
      )
    `)
    .order('created_at', { ascending: false });

  if (error) throw error;
  res.json(data);
};

/** Últimos 20 costos de compra de un producto, para la gráfica de precios. */
export const getProductPriceHistory = async (req: Request, res: Response) => {
  const { id } = req.params;

  const { data, error } = await supabase
    .from('purchase_items')
    .select('unit_cost, created_at, purchases(supplier_name)')
    .eq('product_id', id)
    .order('created_at', { ascending: true })
    .limit(20);

  if (error) throw error;

  const formattedData = ((data ?? []) as PriceHistoryRow[]).map((item) => {
    const purchase = Array.isArray(item.purchases) ? item.purchases[0] : item.purchases;
    return {
      date: new Date(item.created_at).toLocaleDateString('es-DO', { month: 'short', day: 'numeric' }),
      price: Number(item.unit_cost),
      supplier: purchase?.supplier_name || 'Desconocido',
    };
  });

  res.json(formattedData);
};
