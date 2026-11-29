import { z } from 'zod';

export const saleItemSchema = z.object({
  product_id: z.string().uuid('debe ser un UUID válido'),
  quantity: z.number().int('debe ser un número entero').positive('debe ser mayor que 0').max(10_000),
  /**
   * Se acepta por compatibilidad con clientes anteriores, pero se ignora:
   * el precio se lee siempre de la base de datos.
   */
  price: z.unknown().optional(),
});

const optionalText = (max: number) =>
  z.string().trim().max(max).optional().transform(v => (v ? v : undefined));

export const createSaleSchema = z.object({
  items: z.array(saleItemSchema).min(1, 'El carrito está vacío').max(200),
  payment_method: z.enum(['cash', 'card', 'transfer']).default('cash'),
  ncf: optionalText(19),
  invoice_type: z.enum(['normal', 'fiscal', 'consumidor']).default('normal'),
  customer_name: optionalText(150).transform(v => v ?? 'Venta Mostrador'),
  customer_rnc: optionalText(20),
  // subtotal, tax y total del cliente se ignoran: los calcula el servidor.
}).superRefine((sale, ctx) => {
  if (sale.invoice_type === 'fiscal' && (!sale.customer_rnc || sale.customer_name === 'Venta Mostrador')) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['customer_rnc'],
      message: 'Crédito fiscal requiere el nombre y el RNC del cliente',
    });
  }
});

export type CreateSaleInput = z.infer<typeof createSaleSchema>;

export const purchaseItemSchema = z.object({
  product_id: z.string().uuid(),
  quantity: z.number().int().positive(),
  unit_cost: z.number().nonnegative(),
  new_selling_price: z.number().nonnegative().optional(),
});

export const createPurchaseSchema = z.object({
  supplier_name: z.string().min(1),
  items: z.array(purchaseItemSchema).min(1),
  total_cost: z.number().nonnegative(),
  receipt_url: z.string().url().optional(),
});
