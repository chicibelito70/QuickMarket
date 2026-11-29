export interface TotalsLine {
  price: number;
  quantity: number;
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
 * El precio se captura sin impuesto. El impuesto se calcula y redondea por línea
 * (a centavos) y luego se suma, para que el ticket cuadre línea por línea.
 * Se trabaja en centavos enteros para evitar errores de coma flotante.
 */
export const calculateTotals = (lines: TotalsLine[], taxRate: number): SaleTotals => {
  let subtotalCents = 0;
  let taxCents = 0;

  for (const { price, quantity } of lines) {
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
