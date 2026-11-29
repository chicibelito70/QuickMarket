import { describe, it, expect } from 'vitest';
import { calculateSaleTotals, mergeLines } from './saleCalculator';

describe('calculateSaleTotals', () => {
  it('calcula líneas, subtotal, impuesto y total con 18 %', () => {
    const totals = calculateSaleTotals(
      [
        { product_id: 'p1', quantity: 2, unit_price: 1.5 }, // 3.00 -> 0.54
        { product_id: 'p2', quantity: 1, unit_price: 2.1 }, // 2.10 -> 0.378 -> 0.38
      ],
      0.18,
    );

    expect(totals).toEqual({
      items: [
        { product_id: 'p1', quantity: 2, unit_price: 1.5, tax_rate: 0.18, total_price: 3, tax_amount: 0.54 },
        { product_id: 'p2', quantity: 1, unit_price: 2.1, tax_rate: 0.18, total_price: 2.1, tax_amount: 0.38 },
      ],
      subtotal: 5.1,
      tax: 0.92,
      total: 6.02,
    });
  });

  it('redondea el impuesto por línea (igual que el frontend)', () => {
    // 0.10 * 18 % = 0.018 -> 0.02 por línea; tres líneas = 0.06 (sobre el total serían 0.05).
    const lines = ['a', 'b', 'c'].map(id => ({ product_id: id, quantity: 1, unit_price: 0.1 }));
    expect(calculateSaleTotals(lines, 0.18).tax).toBe(0.06);
  });

  it('evita errores de coma flotante', () => {
    const totals = calculateSaleTotals([{ product_id: 'p', quantity: 3, unit_price: 0.1 }], 0);
    expect(totals.subtotal).toBe(0.3);
    expect(totals.items[0].total_price).toBe(0.3);
  });

  it('con tasa 0 el total es el subtotal', () => {
    expect(calculateSaleTotals([{ product_id: 'p', quantity: 3, unit_price: 5.4 }], 0))
      .toMatchObject({ subtotal: 16.2, tax: 0, total: 16.2 });
  });

  it('usa el ITBIS de cada producto y la tasa por defecto si no tiene', () => {
    const totals = calculateSaleTotals(
      [
        { product_id: 'arroz', quantity: 1, unit_price: 10, tax_rate: 0 },     // exento
        { product_id: 'aceite', quantity: 1, unit_price: 10, tax_rate: 0.16 }, // 1.60
        { product_id: 'pan', quantity: 1, unit_price: 10, tax_rate: null },    // 18 % -> 1.80
      ],
      0.18,
    );
    expect(totals.items.map(i => [i.tax_rate, i.tax_amount])).toEqual([[0, 0], [0.16, 1.6], [0.18, 1.8]]);
    expect(totals).toMatchObject({ subtotal: 30, tax: 3.4, total: 33.4 });
  });

  it('rechaza una tasa de producto inválida', () => {
    expect(() => calculateSaleTotals([{ product_id: 'p', quantity: 1, unit_price: 1, tax_rate: 18 }], 0.18)).toThrow(RangeError);
  });

  it('rechaza tasas fuera de 0..1', () => {
    expect(() => calculateSaleTotals([], 18)).toThrow(RangeError);
    expect(() => calculateSaleTotals([], -0.1)).toThrow(RangeError);
    expect(() => calculateSaleTotals([], NaN)).toThrow(RangeError);
  });
});

describe('mergeLines', () => {
  it('suma las cantidades del mismo producto y conserva el orden', () => {
    expect(mergeLines([
      { product_id: 'a', quantity: 1 },
      { product_id: 'b', quantity: 2 },
      { product_id: 'a', quantity: 3 },
    ])).toEqual([
      { product_id: 'a', quantity: 4 },
      { product_id: 'b', quantity: 2 },
    ]);
  });
});
