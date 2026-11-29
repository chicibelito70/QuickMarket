import type { ProductInput } from '../../types';

/** Valores del formulario como texto, tal como los manejan los inputs. */
export interface ProductFormState {
  name: string;
  sku: string;
  category: string;
  price: string;
  stock: string;
  min_stock: string;
}

export const EMPTY_PRODUCT_FORM: ProductFormState = {
  name: '',
  sku: '',
  category: '',
  price: '',
  stock: '',
  min_stock: '10'
};

/** Convierte los textos del formulario en los datos que se guardan. */
export const toProductInput = (form: ProductFormState): ProductInput => ({
  name: form.name.trim(),
  sku: form.sku.trim(),
  category: form.category,
  price: parseFloat(form.price),
  stock: parseInt(form.stock, 10),
  min_stock: parseInt(form.min_stock, 10)
});
