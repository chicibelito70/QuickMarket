export interface PricedLine {
  product_id: string;
  quantity: number;
  /** Precio unitario sin impuesto, tomado de la base de datos. */
  unit_price: number;
}

export interface CalculatedLine extends PricedLine {
  /** Importe de la línea sin impuesto. */
  total_price: number;
  tax_amount: number;
}

export interface SaleTotals {
  items: CalculatedLine[];
  subtotal: number;
  tax: number;
  total: number;
}

const toCents = (amount: number): number => Math.round(amount * 100);

/**
 * Junta las líneas repetidas del mismo producto sumando sus cantidades.
 * Así la validación de stock en SQL ve la cantidad real que se vende.
 */
export const mergeLines = <T extends { product_id: string; quantity: number }>(lines: T[]): T[] => {
  const byProduct = new Map<string, T>();
  for (const line of lines) {
    const existing = byProduct.get(line.product_id);
    byProduct.set(line.product_id, existing ? { ...existing, quantity: existing.quantity + line.quantity } : { ...line });
  }
  return [...byProduct.values()];
};

/**
 * Calcula el detalle y los totales de una venta.
 *
 * Mismo criterio que el frontend (`calculateTotals`): el precio no incluye impuesto,
 * el impuesto se calcula y redondea por línea a centavos, y luego se suma.
 * Todo se hace en centavos enteros para evitar errores de coma flotante.
 */
export const calculateSaleTotals = (lines: PricedLine[], taxRate: number): SaleTotals => {
  if (!Number.isFinite(taxRate) || taxRate < 0 || taxRate > 1) {
    throw new RangeError(`Tasa de impuesto inválida: ${taxRate}`);
  }

  let subtotalCents = 0;
  let taxCents = 0;

  const items = lines.map(line => {
    const lineCents = toCents(line.unit_price * line.quantity);
    const lineTaxCents = Math.round(lineCents * taxRate);
    subtotalCents += lineCents;
    taxCents += lineTaxCents;
    return { ...line, total_price: lineCents / 100, tax_amount: lineTaxCents / 100 };
  });

  return {
    items,
    subtotal: subtotalCents / 100,
    tax: taxCents / 100,
    total: (subtotalCents + taxCents) / 100,
  };
};
