import type { Request, Response } from 'express';
import { supabase } from '../lib/supabase';
import { notFound, unauthorized } from '../lib/httpError';
import { mapBusinessError } from '../lib/dbErrors';
import { parseInput } from '../lib/validation';
import { getTaxRate } from '../config/tax';
import { createSaleSchema } from '../schemas/transactionSchemas';
import { calculateSaleTotals, mergeLines, type PricedLine } from '../services/saleCalculator';

interface ProductPriceRow {
  id: string;
  price: number | string;
}

/** Lee el precio actual de cada producto. Lanza 404 si alguno no existe. */
const loadPrices = async (productIds: string[]): Promise<Map<string, number>> => {
  const { data, error } = await supabase.from('products').select('id, price').in('id', productIds);
  if (error) throw error;

  const prices = new Map(((data ?? []) as ProductPriceRow[]).map(p => [p.id, Number(p.price)]));
  const missing = productIds.find(id => !prices.has(id));
  if (missing) throw notFound(`Producto no encontrado: ${missing}`);
  return prices;
};

/**
 * Registra una venta.
 *
 * El cliente solo indica qué productos y cuántos. El servidor lee los precios de la
 * base de datos y calcula subtotal, impuesto y total; los montos del cuerpo se ignoran.
 * La función SQL `create_sale` valida el stock, inserta la venta y sus líneas y
 * descuenta el inventario en una sola transacción.
 */
export const createSale = async (req: Request, res: Response) => {
  const input = parseInput(createSaleSchema, req.body);

  const userId = req.user?.id;
  if (!userId) throw unauthorized('Usuario no autenticado.');

  const lines = mergeLines(input.items.map(({ product_id, quantity }) => ({ product_id, quantity })));
  const prices = await loadPrices(lines.map(l => l.product_id));
  const priced: PricedLine[] = lines.map(l => ({ ...l, unit_price: prices.get(l.product_id)! }));
  const totals = calculateSaleTotals(priced, getTaxRate());

  const { data, error } = await supabase.rpc('create_sale', {
    p_user_id: userId,
    p_items: totals.items.map(({ product_id, quantity, unit_price, total_price }) => ({
      product_id, quantity, unit_price, total_price,
    })),
    p_subtotal: totals.subtotal,
    p_tax_amount: totals.tax,
    p_total_amount: totals.total,
    p_payment_method: input.payment_method,
    p_ncf: input.ncf ?? null,
    p_invoice_type: input.invoice_type,
    p_customer_name: input.customer_name,
    p_customer_rnc: input.customer_rnc ?? null,
  });

  if (error) throw mapBusinessError(error);

  // Se devuelven los montos calculados para que el ticket muestre exactamente lo registrado.
  res.status(201).json({
    message: 'Sale completed successfully',
    saleId: data,
    subtotal: totals.subtotal,
    tax: totals.tax,
    total: totals.total,
    items: totals.items,
  });
};
