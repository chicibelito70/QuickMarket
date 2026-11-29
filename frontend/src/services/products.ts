import { supabase } from '../lib/supabase';
import { sanitizeSearchTerm } from '../lib/search';
import { DEFAULT_TAX_RATE } from '../lib/tax';
import type { Product, ProductInput } from '../types';

/** Fila tal como la devuelve PostgREST: los DECIMAL pueden llegar como texto. */
type ProductRow = Omit<Product, 'price' | 'stock' | 'min_stock' | 'tax_rate' | 'category_id'> & {
  price: number | string | null;
  stock: number | string | null;
  min_stock: number | string | null;
  /** Puede faltar si la base aún no tiene la migración de la tarea 6. */
  tax_rate?: number | string | null;
  category_id?: string | null;
};

const toNumber = (value: number | string | null | undefined, fallback = 0): number => {
  const n = typeof value === 'string' ? parseFloat(value) : value;
  return typeof n === 'number' && Number.isFinite(n) ? n : fallback;
};

export const DEFAULT_MIN_STOCK = 10;

export const normalizeProduct = (row: ProductRow): Product => ({
  ...row,
  category_id: row.category_id ?? null,
  price: toNumber(row.price),
  stock: toNumber(row.stock),
  min_stock: toNumber(row.min_stock, DEFAULT_MIN_STOCK),
  tax_rate: toNumber(row.tax_rate, DEFAULT_TAX_RATE),
});

export const isLowStock = (product: Pick<Product, 'stock' | 'min_stock'>): boolean =>
  product.stock <= (product.min_stock || DEFAULT_MIN_STOCK);

/** Productos activos (los dados de baja no aparecen en el catálogo, el POS ni los reportes de inventario). */
export const listProducts = async (orderBy: 'name' | 'stock' = 'name'): Promise<Product[]> => {
  const { data, error } = await supabase
    .from('products')
    .select('*')
    .eq('is_deleted', false)
    .order(orderBy, { ascending: true });
  if (error) throw error;
  return ((data ?? []) as ProductRow[]).map(normalizeProduct);
};

/** Busca por nombre o SKU (coincidencia parcial). Devuelve [] si el texto queda vacío. */
export const searchProducts = async (term: string, limit = 5): Promise<Product[]> => {
  const clean = sanitizeSearchTerm(term);
  if (!clean) return [];
  const { data, error } = await supabase
    .from('products')
    .select('*')
    .or(`name.ilike.%${clean}%,sku.ilike.%${clean}%`)
    .eq('is_deleted', false)
    .limit(limit);
  if (error) throw error;
  return ((data ?? []) as ProductRow[]).map(normalizeProduct);
};

/** Busca un producto activo por SKU exacto. Devuelve null si no existe o fue dado de baja. */
export const findProductBySku = async (sku: string): Promise<Product | null> => {
  const { data, error } = await supabase
    .from('products')
    .select('*')
    .eq('sku', sku.trim())
    .eq('is_deleted', false)
    .maybeSingle();
  if (error) throw error;
  return data ? normalizeProduct(data as ProductRow) : null;
};

export const createProduct = async (input: ProductInput): Promise<void> => {
  const { error } = await supabase.from('products').insert([input]);
  if (error) throw error;
};

export const updateProduct = async (id: string, input: ProductInput): Promise<void> => {
  const { error } = await supabase.from('products').update(input).eq('id', id);
  if (error) throw error;
};

/**
 * Da de baja un producto (borrado lógico). Deja de aparecer en el catálogo y el POS,
 * pero las ventas y compras pasadas lo siguen mostrando. El SKU queda libre.
 */
export const deleteProduct = async (id: string): Promise<void> => {
  const { error } = await supabase.from('products').update({ is_deleted: true }).eq('id', id);
  if (error) throw error;
};
