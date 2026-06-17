import { Request, Response } from 'express';
import { supabase } from '../lib/supabase';
import { createSaleSchema } from '../schemas/transactionSchemas';
import { handleError, validationError } from '../utils/apiHelpers';

export const createSale = async (req: Request, res: Response) => {
  const parsed = createSaleSchema.safeParse(req.body);
  if (!parsed.success) return validationError(res, parsed.error);

  const { items, subtotal, tax, total, payment_method, ncf, invoice_type, customer_name, customer_rnc } = parsed.data;
  const userId = req.user?.id;

  if (!userId) {
    return res.status(401).json({ error: 'Usuario no autenticado.' });
  }

  const saleItems = items.map((item) => ({
    product_id: item.product_id,
    quantity: item.quantity,
    unit_price: item.price,
    total_price: parseFloat((item.price * item.quantity).toFixed(2)),
  }));

  try {
    const tenantId = (req.body.tenant_id as string | undefined) ?? req.profile?.tenant_id;

  if (!tenantId) {
    return res.status(400).json({ error: 'Tenant ID no está asignado para esta operación.' });
  }

  const { data, error } = await supabase.rpc('create_sale', {
      p_user_id: userId,
      p_tenant_id: tenantId,
      p_items: saleItems,
      p_subtotal: subtotal,
      p_tax_amount: tax,
      p_total_amount: total,
      p_payment_method: payment_method,
      p_ncf: ncf ?? null,
      p_invoice_type: invoice_type,
      p_customer_name: customer_name,
      p_customer_rnc: customer_rnc ?? null,
    });

    if (error) throw error;

    res.status(201).json({ message: 'Sale completed successfully', saleId: data });
  } catch (error: unknown) {
    return handleError(res, error);
  }
};
