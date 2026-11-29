export interface TotalsLine {
  price: number;
  quantity: number;
  /** ITBIS de la línea. Si falta, se usa la tasa por defecto. */
  taxRate?: number;
}

export interface SaleTotals {
  subtotal: number;
  tax: number;
  total: number;
}

const toCents = (amount: number): number => Math.round(amount * 100);

/**
 * Calcula subtotal, impuesto y total de una venta.
 *
 * El precio se captura sin impuesto. Cada línea usa su propio ITBIS (o defaultTaxRate).
 * El impuesto se calcula y redondea por línea
 * (a centavos) y luego se suma, para que el ticket cuadre línea por línea.
 * Se trabaja en centavos enteros para evitar errores de coma flotante.
 */
export const calculateTotals = (lines: TotalsLine[], defaultTaxRate: number): SaleTotals => {
  let subtotalCents = 0;
  let taxCents = 0;

  for (const { price, quantity, taxRate = defaultTaxRate } of lines) {
    const lineCents = toCents(price * quantity);
    subtotalCents += lineCents;
    taxCents += Math.round(lineCents * taxRate);
  }

  return {
    subtotal: subtotalCents / 100,
    tax: taxCents / 100,
    total: (subtotalCents + taxCents) / 100,
  };
};
