import { describe, it, expect } from 'vitest';
import { EMPTY_PRODUCT_FORM, toProductForm, toProductInput } from './productForm';
import type { Product } from '../../types';

const product: Product = {
  id: 'p1', name: 'Aceite 1L', sku: '750400', category: 'Abarrotes', category_id: 'c4',
  price: 3.2, stock: 15, min_stock: 10, tax_rate: 0.16,
};

describe('productForm', () => {
  it('un producto nuevo usa 18 % de ITBIS y sin categoría', () => {
    expect(EMPTY_PRODUCT_FORM).toMatchObject({ category_id: '', tax_rate: '0.18', min_stock: '10' });
  });

  it('carga un producto y lo vuelve a convertir sin perder datos', () => {
    const form = toProductForm(product);
    expect(form).toEqual({ name: 'Aceite 1L', sku: '750400', category_id: 'c4', price: '3.2', stock: '15', min_stock: '10', tax_rate: '0.16' });
    expect(toProductInput(form)).toEqual({ name: 'Aceite 1L', sku: '750400', category_id: 'c4', price: 3.2, stock: 15, min_stock: 10, tax_rate: 0.16 });
  });

  it('guarda category_id null si se elige "Sin categoría" y no envía el nombre', () => {
    const input = toProductInput({ ...toProductForm(product), category_id: '', name: '  Aceite  ', tax_rate: '0' });
    expect(input).toMatchObject({ category_id: null, name: 'Aceite', tax_rate: 0 });
    expect(input).not.toHaveProperty('category');
  });
});
