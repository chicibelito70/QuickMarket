import type { Request, Response } from 'express';
import { supabase } from '../lib/supabase';
import { badRequest, notFound } from '../lib/httpError';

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
  }

  res.status(201).json({ message: 'Sale completed successfully', saleId: saleData.id });
};
