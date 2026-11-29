import type { Request, Response } from 'express';
import { supabase } from '../lib/supabase';
import { badRequest, notFound } from '../lib/httpError';
import { createSaleSchema } from '../schemas/transactionSchemas';
import { handleError, validationError } from '../utils/apiHelpers';

interface SaleItemInput {
  product_id: string;
  quantity: number;
  price: number;
}

/**
 * Registra una venta.
 * Nota: la validación del cuerpo, el cálculo de totales en el servidor (tarea 5)
 * y la transacción atómica (tarea 7) todavía están pendientes.
 */
export const createSale = async (req: Request, res: Response) => {
  const { items, subtotal, tax, total, payment_method } = req.body as {
    items?: SaleItemInput[];
    subtotal?: number;
    tax?: number;
    total?: number;
    payment_method?: string;
  };
  const userId = req.user?.id;

  if (!Array.isArray(items) || items.length === 0) {
    throw badRequest('El carrito está vacío');
  }

  // 1. Verificar stock de todos los productos
  for (const item of items) {
    const { data: product, error } = await supabase
      .from('products')
      .select('name, stock')
      .eq('id', item.product_id)
      .maybeSingle();

    if (error) throw error;
    if (!product) throw notFound(`Producto no encontrado: ${item.product_id}`);
    if (product.stock < item.quantity) {
      throw badRequest(`Stock insuficiente para: ${product.name}. Disponible: ${product.stock}`);
    }
  }

  // 2. Cabecera de la venta
  const { data: saleData, error: saleError } = await supabase
    .from('sales')
    .insert({
      user_id: userId,
      subtotal: subtotal ?? (Number(total) - Number(tax)),
      tax_amount: tax,
      total_amount: total,
      payment_method: payment_method || 'cash'
    })
    .select()
    .single();

  if (saleError) throw saleError;

  // 3. Líneas de la venta
  const saleItems = items.map(item => ({
    sale_id: saleData.id,
    product_id: item.product_id,
    quantity: item.quantity,
    unit_price: item.price,
    total_price: item.price * item.quantity
  }));

  const { error: itemsError } = await supabase.from('sale_items').insert(saleItems);
  if (itemsError) throw itemsError;

  // 4. Descontar stock
  for (const item of items) {
    const { data: product, error: readError } = await supabase
      .from('products')
      .select('stock')
      .eq('id', item.product_id)
      .single();
    if (readError) throw readError;

    const { error: updateError } = await supabase
      .from('products')
      .update({ stock: product.stock - item.quantity })
      .eq('id', item.product_id);
    if (updateError) throw updateError;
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

    if (error) throw error;

    res.status(201).json({ message: 'Sale completed successfully', saleId: data });
  } catch (error: unknown) {
    return handleError(res, error);
  }

  res.status(201).json({ message: 'Sale completed successfully', saleId: saleData.id });
};
