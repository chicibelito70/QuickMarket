import { describe, it, expect } from 'vitest';
import { calculateTotals } from './saleTotals';

describe('calculateTotals', () => {
  it('devuelve ceros para un carrito vacío', () => {
    expect(calculateTotals([], 0.15)).toEqual({ subtotal: 0, tax: 0, total: 0 });
  });

  it('calcula subtotal, impuesto y total con 15 %', () => {
    const totals = calculateTotals(
      [
        { price: 1.5, quantity: 2 }, // 3.00 -> IVA 0.45
        { price: 2.1, quantity: 1 }, // 2.10 -> IVA 0.315 -> 0.32
      ],
      0.15,
    );
    expect(totals).toEqual({ subtotal: 5.1, tax: 0.77, total: 5.87 });
  });

  it('redondea el impuesto por línea, no sobre el total', () => {
    // Tres líneas de 0.10: IVA por línea 0.015 -> 0.02 cada una = 0.06.
    // Sobre el total sería 0.30 * 0.15 = 0.045 -> 0.05.
    const lines = [
      { price: 0.1, quantity: 1 },
      { price: 0.1, quantity: 1 },
      { price: 0.1, quantity: 1 },
    ];
    expect(calculateTotals(lines, 0.15).tax).toBe(0.06);
  });

  it('evita errores de coma flotante', () => {
    // 0.1 * 3 = 0.30000000000000004 en coma flotante.
    const totals = calculateTotals([{ price: 0.1, quantity: 3 }], 0);
    expect(totals.subtotal).toBe(0.3);
    expect(totals.total).toBe(0.3);
  });

  it('usa el ITBIS de cada línea y la tasa por defecto si no tiene', () => {
    const totals = calculateTotals(
      [
        { price: 10, quantity: 1, taxRate: 0 },    // exento
        { price: 10, quantity: 1, taxRate: 0.16 }, // 1.60
        { price: 10, quantity: 1 },                // 18 % -> 1.80
      ],
      0.18,
    );
    expect(totals).toEqual({ subtotal: 30, tax: 3.4, total: 33.4 });
  });

  it('con tasa 0 el total es igual al subtotal', () => {
    const totals = calculateTotals([{ price: 5.4, quantity: 3 }], 0);
    expect(totals).toEqual({ subtotal: 16.2, tax: 0, total: 16.2 });
  });
});
