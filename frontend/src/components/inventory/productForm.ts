import { DEFAULT_TAX_RATE } from '../../lib/tax';
import type { Product, ProductInput } from '../../types';

/** Valores del formulario como texto, tal como los manejan los inputs. */
export interface ProductFormState {
  name: string;
  sku: string;
  /** Id de la categoría, o '' para "sin categoría". */
  category_id: string;
  price: string;
  stock: string;
  min_stock: string;
  tax_rate: string;
}

/** Tasas de ITBIS de República Dominicana que se pueden elegir en el formulario. */
export const TAX_RATE_OPTIONS = [
  { value: '0.18', label: '18 % (general)' },
  { value: '0.16', label: '16 % (reducida)' },
  { value: '0', label: 'Exento' },
] as const;

export const EMPTY_PRODUCT_FORM: ProductFormState = {
  name: '',
  sku: '',
  category_id: '',
  price: '',
  stock: '',
  min_stock: '10',
  tax_rate: String(DEFAULT_TAX_RATE),
};

/** Carga un producto existente en el formulario. */
export const toProductForm = (product: Product): ProductFormState => ({
  name: product.name,
  sku: product.sku,
  category_id: product.category_id ?? '',
  price: product.price.toString(),
  stock: product.stock.toString(),
  min_stock: product.min_stock.toString(),
  tax_rate: product.tax_rate.toString(),
});

/** Convierte los textos del formulario en los datos que se guardan. */
export const toProductInput = (form: ProductFormState): ProductInput => ({
  name: form.name.trim(),
  sku: form.sku.trim(),
  category_id: form.category_id || null,
  price: parseFloat(form.price),
  stock: parseInt(form.stock, 10),
  min_stock: parseInt(form.min_stock, 10),
  tax_rate: parseFloat(form.tax_rate),
});
