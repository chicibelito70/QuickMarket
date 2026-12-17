import type { Request, Response } from 'express';
import { supabase } from '../lib/supabase';
import { conflict, notFound, unauthorized } from '../lib/httpError';
import { mapBusinessError } from '../lib/dbErrors';
import { parseInput } from '../lib/validation';
import { getTaxRate } from '../config/tax';

const getConfiguredTaxRate = async (): Promise<number> => {
  try {
    const { data, error } = await supabase
      .from('settings')
      .select('tax_rate')
      .eq('id', 1)
      .maybeSingle();
    if (!error && data && data.tax_rate !== null && data.tax_rate !== undefined) {
      return Number(data.tax_rate);
    }
  } catch {
    // Fallback to env/default tax rate if settings table is unavailable
  }
  return getTaxRate();
};
import { createSaleSchema } from '../schemas/transactionSchemas';
import { calculateSaleTotals, mergeLines, type PricedLine } from '../services/saleCalculator';

interface ProductPriceRow {
  id: string;
  name: string;
  price: number | string;
  tax_rate: number | string | null;
  is_deleted?: boolean | null;
}

/** Fila que devuelve `create_sale` (RETURNS TABLE). */
interface CreateSaleRow {
  sale_id: string;
  ncf: string;
  sequence_number: number | string;
}

interface ProductPricing {
  price: number;
  taxRate: number | null;
}

/**
 * Lee el precio y el ITBIS actuales de cada producto.
 * Lanza 404 si alguno no existe y 409 si fue dado de baja.
 */
const loadPricing = async (productIds: string[]): Promise<Map<string, ProductPricing>> => {
  const { data, error } = await supabase.from('products').select('id, name, price, tax_rate, is_deleted').in('id', productIds);
  if (error) throw error;

  const rows = (data ?? []) as ProductPriceRow[];
  const deleted = rows.find(p => p.is_deleted);
  if (deleted) throw conflict(`El producto "${deleted.name}" fue dado de baja y no se puede vender.`);

  const pricing = new Map(rows.map(p => [p.id, {
    price: Number(p.price),
    taxRate: p.tax_rate === null || p.tax_rate === undefined ? null : Number(p.tax_rate),
  }]));
  const missing = productIds.find(id => !pricing.has(id));
  if (missing) throw notFound(`Producto no encontrado: ${missing}`);
  return pricing;
};

/**
 * Registra una venta.
 *
 * El cliente solo indica qué productos y cuántos. El servidor lee los precios de la
 * base de datos y calcula subtotal, impuesto y total; los montos del cuerpo se ignoran.
 * La función SQL `create_sale` valida el stock, asigna el NCF consecutivo, inserta la venta
 * y sus líneas y descuenta el inventario en una sola transacción.
 */
export const createSale = async (req: Request, res: Response) => {
  const input = parseInput(createSaleSchema, req.body);

  const userId = req.user?.id;
  if (!userId) throw unauthorized('Usuario no autenticado.');

  const lines = mergeLines(input.items.map(({ product_id, quantity }) => ({ product_id, quantity })));
  const pricing = await loadPricing(lines.map(l => l.product_id));
  const configuredTaxRate = await getConfiguredTaxRate();
  const priced: PricedLine[] = lines.map(l => {
    const { price, taxRate } = pricing.get(l.product_id)!;
    return { ...l, unit_price: price, tax_rate: configuredTaxRate === 0 ? 0 : taxRate };
  });
  const totals = calculateSaleTotals(priced, configuredTaxRate);

  const { data, error } = await supabase.rpc('create_sale', {
    p_user_id: userId,
    p_items: totals.items.map(({ product_id, quantity, unit_price, total_price }) => ({
      product_id, quantity, unit_price, total_price,
    })),
    p_subtotal: totals.subtotal,
    p_tax_amount: totals.tax,
    p_total_amount: totals.total,
    p_payment_method: input.payment_method,
    p_invoice_type: input.invoice_type,
    p_customer_name: input.customer_name,
    p_customer_rnc: input.customer_rnc ?? null,
  });

  if (error) {
    console.error('create_sale RPC error:', error);
    throw mapBusinessError(error);
  }

  const sale = (Array.isArray(data) ? data[0] : data) as CreateSaleRow | null;
  if (!sale?.sale_id) throw new Error('create_sale no devolvió la venta');

  // Se devuelven los montos calculados para que el ticket muestre exactamente lo registrado.
  res.status(201).json({
    message: 'Sale completed successfully',
    saleId: sale.sale_id,
    ncf: sale.ncf,
    invoiceType: input.invoice_type,
    subtotal: totals.subtotal,
    tax: totals.tax,
    total: totals.total,
    items: totals.items,
  });
};
