import { api } from '../lib/api';

export type ModulePermission = 'billing' | 'cash' | 'inventory' | 'purchases' | 'reports';

export interface RolePermissions {
  supervisor: ModulePermission[];
  cashier: ModulePermission[];
}

export interface StoreSettings {
  id?: number;
  store_name: string;
  store_rnc: string;
  store_address: string;
  store_phone: string;
  receipt_footer: string;
  tax_rate: number;
  currency: string;
  default_min_stock: number;
  require_cash_shift_for_billing?: boolean;
  auto_print_receipt?: boolean;
  enable_ncf?: boolean;
  role_permissions?: RolePermissions;
  updated_at?: string;
}

export type UpdateSettingsInput = Partial<Omit<StoreSettings, 'id' | 'updated_at'>>;

export const getSettings = async (): Promise<StoreSettings> => {
  const { data } = await api.get<StoreSettings>('/api/settings');
  return data;
};

export const updateSettings = async (input: UpdateSettingsInput): Promise<StoreSettings> => {
  const { data } = await api.patch<StoreSettings>('/api/settings', input);
  return data;
};
