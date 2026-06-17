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
    const tenantId = (req.body.tenant_id as string | undefined) ?? req.profile?.tenant_id;

  if (!tenantId) {
    return res.status(400).json({ error: 'Tenant ID no está asignado para esta operación.' });
  }

  const { data, error } = await supabase.rpc('create_purchase', {
      p_user_id: userId,
      p_tenant_id: tenantId,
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
    const tenantId = req.profile?.tenant_id;
    const query = supabase
      .from('purchases')
      .select(`
        *,
        purchase_items(
          *,
          products(name, sku)
        )
      `)
      .order('created_at', { ascending: false });

    if (req.profile?.role !== 'master' && tenantId) {
      query.eq('tenant_id', tenantId);
    }

    const { data, error } = await query;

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
    const tenantId = req.profile?.tenant_id;
    const query = supabase
      .from('purchase_items')
      .select('unit_cost, created_at, purchases(supplier_name)')
      .eq('product_id', id)
      .order('created_at', { ascending: true })
      .limit(20);

    if (req.profile?.role !== 'master' && tenantId) {
      query.eq('tenant_id', tenantId);
    }

    const { data, error } = await query;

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
