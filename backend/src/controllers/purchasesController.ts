import { Request, Response } from 'express';
import { supabase } from '../lib/supabase';
import { createPurchaseSchema } from '../schemas/transactionSchemas';
import { handleError, validationError } from '../utils/apiHelpers';

export const createPurchase = async (req: Request, res: Response) => {
  const parsed = createPurchaseSchema.safeParse(req.body);
  if (!parsed.success) return validationError(res, parsed.error);

  const { supplier_name, items, total_cost, receipt_url } = parsed.data;
  const userId = req.user?.id;

  if (!userId) {
    return res.status(401).json({ error: 'Usuario no autenticado.' });
  }

  const purchaseItems = items.map((item) => ({
    product_id: item.product_id,
    quantity: item.quantity,
    unit_cost: item.unit_cost,
    total_cost: parseFloat((item.quantity * item.unit_cost).toFixed(2)),
    new_selling_price: item.new_selling_price ?? null,
  }));

  try {
    const { data, error } = await supabase.rpc('create_purchase', {
      p_user_id: userId,
      p_supplier_name: supplier_name,
      p_items: purchaseItems,
      p_total_cost: total_cost,
      p_receipt_url: receipt_url ?? null,
    });

    if (error) throw error;

    res.status(201).json({ message: 'Compra registrada con éxito y stock actualizado', purchaseId: data });
  } catch (error: unknown) {
    return handleError(res, error);
  }
};

// Obtener el historial de compras
export const getPurchases = async (req: Request, res: Response) => {
  try {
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
  } catch (error: unknown) {
    return handleError(res, error);
  }
};

// Obtener historial de precios de compra de un producto específico
export const getProductPriceHistory = async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    const { data, error } = await supabase
      .from('purchase_items')
      .select('unit_cost, created_at, purchases(supplier_name)')
      .eq('product_id', id)
      .order('created_at', { ascending: true })
      .limit(20);

    if (error) throw error;

    const formattedData = data.map((item: any) => ({
      date: new Date(item.created_at).toLocaleDateString('es-DO', { month: 'short', day: 'numeric' }),
      price: Number(item.unit_cost),
      supplier: item.purchases?.supplier_name || 'Desconocido',
    }));

    res.json(formattedData);
  } catch (error: unknown) {
    return handleError(res, error);
  }
};
