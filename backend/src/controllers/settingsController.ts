import type { Request, Response } from 'express';
import { supabase } from '../lib/supabase';
import { HttpError } from '../lib/httpError';
import { updateSettingsSchema } from '../schemas/settingsSchemas';
import { parseInput } from '../lib/validation';

const DEFAULT_SETTINGS = {
  id: 1,
  store_name: 'QuickMarket',
  store_rnc: '',
  store_address: '',
  store_phone: '',
  receipt_footer: '¡Gracias por su compra!',
  tax_rate: 0.18,
  currency: 'DOP',
  default_min_stock: 10,
  require_cash_shift_for_billing: true,
  auto_print_receipt: true,
  enable_ncf: true,
  role_permissions: {
    supervisor: ['billing', 'cash', 'inventory', 'purchases', 'reports'],
    cashier: ['billing', 'cash'],
  },
};

export const getSettings = async (_req: Request, res: Response) => {
  const { data, error } = await supabase
    .from('settings')
    .select('*')
    .eq('id', 1)
    .maybeSingle();

  if (error) {
    throw new HttpError(500, `Error al obtener la configuración: ${error.message}`);
  }

  res.json(data ?? DEFAULT_SETTINGS);
};

export const updateSettings = async (req: Request, res: Response) => {
  const payload = parseInput(updateSettingsSchema, req.body);

  const { data, error } = await supabase
    .from('settings')
    .upsert(
      {
        id: 1,
        ...payload,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' },
    )
    .select('*')
    .single();

  if (error) {
    throw new HttpError(500, `Error al actualizar la configuración: ${error.message}`);
  }

  res.json(data);
};
