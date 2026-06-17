import { z } from 'zod';

export const saleItemSchema = z.object({
  product_id: z.string().uuid(),
  quantity: z.number().int().positive(),
  price: z.number().nonnegative(),
});

export const createSaleSchema = z.object({
  tenant_id: z.string().uuid().optional(),
  items: z.array(saleItemSchema).min(1),
  subtotal: z.number().nonnegative(),
  tax: z.number().nonnegative(),
  total: z.number().nonnegative(),
  payment_method: z.enum(['cash', 'card', 'transfer']).default('cash'),
  ncf: z.string().optional(),
  invoice_type: z.enum(['normal', 'fiscal', 'consumidor']).default('normal'),
  customer_name: z.string().optional().default('Venta Mostrador'),
  customer_rnc: z.string().optional(),
});

export const purchaseItemSchema = z.object({
  product_id: z.string().uuid(),
  quantity: z.number().int().positive(),
  unit_cost: z.number().nonnegative(),
  new_selling_price: z.number().nonnegative().optional(),
});

export const createPurchaseSchema = z.object({
  tenant_id: z.string().uuid().optional(),
  supplier_name: z.string().min(1),
  items: z.array(purchaseItemSchema).min(1),
  total_cost: z.number().nonnegative(),
  receipt_url: z.string().url().optional(),
});
