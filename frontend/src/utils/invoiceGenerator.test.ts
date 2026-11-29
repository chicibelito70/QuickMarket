import { describe, it, expect } from 'vitest';
import { buildInvoiceRows } from './invoiceGenerator';
import { calculateTotals } from './saleTotals';
import type { CartItem } from '../store/useBillingStore';

const cart: CartItem[] = [
  { id: 'p1', name: 'Leche', price: 1.5, stock: 10, sku: 'L', quantity: 2 },
  { id: 'p2', name: 'Pan', price: 2.1, stock: 10, sku: 'P', quantity: 1 },
];

describe('buildInvoiceRows', () => {
  it('muestra cantidad, ITBIS y valor sin impuesto por línea', () => {
    expect(buildInvoiceRows(cart, 0.18)).toEqual([
      ['2 x Leche', '0.54', '3.00'],
      ['1 x Pan', '0.38', '2.10'],
    ]);
  });

  it('usa el ITBIS propio de cada producto', () => {
    const mixed: CartItem[] = [
      { ...cart[0], tax_rate: 0 },
      { ...cart[1], tax_rate: 0.16 },
    ];
    expect(buildInvoiceRows(mixed, 0.18).map(r => r[1])).toEqual(['0.00', '0.34']);
  });

  it('la suma del ITBIS de las líneas coincide con el impuesto total', () => {
    const rows = buildInvoiceRows(cart, 0.18);
    const lineTax = rows.reduce((acc, r) => acc + Number(r[1]), 0);
    const totals = calculateTotals(cart.map(i => ({ price: i.price, quantity: i.quantity })), 0.18);
    expect(lineTax.toFixed(2)).toBe(totals.tax.toFixed(2));
  });
});
