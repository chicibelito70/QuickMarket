import type { InvoiceType } from '../types';

export const INVOICE_TYPE_LABELS: Record<InvoiceType, string> = {
  normal: 'Ticket Normal',
  consumidor: 'Consumidor Final',
  fiscal: 'Crédito Fiscal',
};

/** Para crédito fiscal la DGII exige nombre y RNC del cliente. Devuelve el error o null. */
export const validateInvoiceCustomer = (type: InvoiceType, customer: { name: string; rnc: string }): string | null => {
  if (type === 'fiscal' && (!customer.name.trim() || !customer.rnc.trim())) {
    return 'Para Crédito Fiscal es obligatorio ingresar el RNC y el Nombre del Cliente.';
  }
  return null;
};

/**
 * Monto recibido y cambio de un cobro.
 * En efectivo, si no se indicó monto (o es inválido) se asume el total exacto.
 * Con tarjeta o transferencia el recibido es el total y no hay cambio.
 */
export const calculatePayment = (total: number, cashReceived: string, isCash: boolean) => {
  const received = parseFloat(cashReceived);
  if (!isCash || !Number.isFinite(received) || received < total) {
    return { received: total, change: 0 };
  }
  return { received, change: Math.round((received - total) * 100) / 100 };
};
