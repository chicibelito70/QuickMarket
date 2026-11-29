import { describe, it, expect } from 'vitest';
import { commonTaxRate, taxLabel } from './taxLabel';

describe('commonTaxRate', () => {
  it('devuelve la tasa si todas las líneas coinciden (las vacías usan la por defecto)', () => {
    expect(commonTaxRate([0.18, undefined, 0.18], 0.18)).toBe(0.18);
  });

  it('devuelve null si se mezclan tasas', () => {
    expect(commonTaxRate([0.18, 0], 0.18)).toBeNull();
  });

  it('sin líneas usa la tasa por defecto', () => {
    expect(commonTaxRate([], 0.18)).toBe(0.18);
  });
});

it('taxLabel muestra el porcentaje solo si hay una tasa común', () => {
  expect(taxLabel(0.18)).toBe('ITBIS (18%)');
  expect(taxLabel(0)).toBe('ITBIS (0%)');
  expect(taxLabel(null)).toBe('ITBIS');
});
