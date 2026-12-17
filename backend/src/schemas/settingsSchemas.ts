import { z } from 'zod';

const modulePermissionSchema = z.enum(['billing', 'cash', 'inventory', 'purchases', 'reports']);

export const updateSettingsSchema = z.object({
  store_name: z.string().trim().min(1, 'El nombre del negocio es obligatorio').max(120).optional(),
  store_rnc: z.string().trim().max(30).optional(),
  store_address: z.string().trim().max(250).optional(),
  store_phone: z.string().trim().max(30).optional(),
  receipt_footer: z.string().trim().max(250).optional(),
  tax_rate: z.number().min(0, 'El ITBIS no puede ser negativo').max(1, 'El ITBIS debe estar entre 0 y 1').optional(),
  currency: z.string().trim().min(1).max(10).optional(),
  default_min_stock: z.number().int().min(0, 'El stock mínimo no puede ser negativo').optional(),
  require_cash_shift_for_billing: z.boolean().optional(),
  auto_print_receipt: z.boolean().optional(),
  enable_ncf: z.boolean().optional(),
  role_permissions: z.object({
    supervisor: z.array(modulePermissionSchema),
    cashier: z.array(modulePermissionSchema),
  }).optional(),
}).refine(data => Object.keys(data).length > 0, {
  message: 'Debes enviar al menos un campo para actualizar',
});

export type UpdateSettingsInput = z.infer<typeof updateSettingsSchema>;
