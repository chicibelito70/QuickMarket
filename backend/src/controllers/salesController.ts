import type { Request, Response } from 'express';
import { supabase } from '../lib/supabase';
import { unauthorized } from '../lib/httpError';
import { mapBusinessError } from '../lib/dbErrors';
import { parseInput } from '../lib/validation';
import { createSaleSchema } from '../schemas/transactionSchemas';

/**
 * Registra una venta llamando a la función SQL `create_sale`, que valida el stock,
 * inserta la venta y sus líneas y descuenta el inventario en una sola transacción.
 */
export const createSale = async (req: Request, res: Response) => {
  const { items, subtotal, tax, total, payment_method, ncf, invoice_type, customer_name, customer_rnc } =
    parseInput(createSaleSchema, req.body);

  const userId = req.user?.id;
  if (!userId) throw unauthorized('Usuario no autenticado.');

  const saleItems = items.map((item) => ({
    product_id: item.product_id,
    quantity: item.quantity,
    unit_price: item.price,
    total_price: parseFloat((item.price * item.quantity).toFixed(2)),
  }));

  const { data, error } = await supabase.rpc('create_sale', {
    p_user_id: userId,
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

  if (error) throw mapBusinessError(error);

  res.status(201).json({ message: 'Sale completed successfully', saleId: data });
};
