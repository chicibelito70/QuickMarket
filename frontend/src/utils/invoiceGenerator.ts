import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { CartItem } from '../store/useBillingStore';
import type { InvoiceType, PaymentMethod, SaleCustomer } from '../types';
import { commonTaxRate, taxLabel } from './taxLabel';
import { getLastTableY } from './pdf';

export interface InvoiceData {
  cart: CartItem[];
  /** 	axRate es la tasa por defecto para las líneas sin ITBIS propio. */
  totals: { subtotal: number; tax: number; total: number; taxRate: number };
  saleId: string;
  paymentMethod: PaymentMethod;
  invoiceType?: InvoiceType;
  ncf: string;
  received?: number;
  change?: number;
  customer?: SaleCustomer;
  store?: {
    name?: string;
    rnc?: string;
    address?: string;
    phone?: string;
    footer?: string;
  };
}

const TYPE_TITLES: Record<InvoiceType, string> = {
  fiscal: 'FACTURA PARA CREDITO FISCAL',
  consumidor: 'FACTURA PARA CONSUMIDOR FINAL',
  normal: 'TICKET DE VENTA (NO FISCAL)',
};

const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  cash: 'Efectivo',
  card: 'Tarjeta',
  transfer: 'Transferencia',
};

/**
 * Filas de la tabla: descripción, ITBIS de la línea y valor de la línea (sin impuesto).
 * El ITBIS se redondea por línea igual que en `calculateTotals`, así la tabla cuadra con el total.
 */
export const buildInvoiceRows = (cart: CartItem[], taxRate: number): string[][] =>
  cart.map(item => {
    const lineCents = Math.round(item.price * item.quantity * 100);
    const taxCents = Math.round(lineCents * (item.tax_rate ?? taxRate));
    return [
      `${item.quantity} x ${item.name}`,
      (taxCents / 100).toFixed(2),
      (lineCents / 100).toFixed(2),
    ];
  });

/** Genera y descarga el ticket térmico (80 mm) con el formato de comprobante DGII. */
export const generateInvoicePDF = ({
  cart, totals, saleId, paymentMethod, invoiceType = 'normal', ncf, received, change, customer, store,
}: InvoiceData) => {
  const doc = new jsPDF({ unit: 'mm', format: [80, 280] });
  const centerX = 40;
  let y = 10;

  // 1. Encabezado
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('QUICK MARKET', centerX, y, { align: 'center' });

  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  y += 5;
  doc.text('Calle Falsa 123, Ciudad', centerX, y, { align: 'center' });
  y += 4;
  doc.text('Tel: 099-999-999', centerX, y, { align: 'center' });

  if (invoiceType !== 'normal') {
    y += 6;
    doc.text('Dirección General de Impuestos Internos', centerX, y, { align: 'center' });
    y += 4;
    doc.text('RNC: 401506254', centerX, y, { align: 'center' });
    y += 4;
    doc.text('RES DGII: 23-2009 DEL 06/ABRIL/2009', centerX, y, { align: 'center' });
    y += 6;
    doc.setFont('helvetica', 'bold');
    doc.text('COMPROBANTE AUTORIZADO POR DGII', centerX, y, { align: 'center' });
  }

  // Fecha y hora de República Dominicana
  y += 8;
  doc.setFont('helvetica', 'normal');
  const now = new Date();
  const dateStr = now.toLocaleDateString('es-DO', { timeZone: 'America/Santo_Domingo' });
  const timeStr = now.toLocaleTimeString('es-DO', { timeZone: 'America/Santo_Domingo', hour12: true });
  doc.text(`${dateStr}  ${timeStr}`, 5, y);

  y += 5;
  doc.text('NIF: 123456000000002', 5, y);
  y += 5;
  doc.text(`${invoiceType === 'normal' ? 'Ticket' : 'NCF'}: ${ncf}`, 5, y);

  if (customer?.name || customer?.rnc) {
    y += 5;
    doc.line(5, y, 75, y);
    y += 4;
    doc.setFont('helvetica', 'bold');
    if (customer.name) {
      doc.text(`CLIENTE: ${customer.name.toUpperCase()}`, 5, y);
      y += 4;
    }
    if (customer.rnc) {
      doc.text(`RNC/CED: ${customer.rnc}`, 5, y);
      y += 4;
    }
    doc.setFont('helvetica', 'normal');
  }

  y += 2;
  doc.line(5, y, 75, y);
  y += 5;
  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.text(TYPE_TITLES[invoiceType], centerX, y, { align: 'center' });
  y += 2;
  doc.line(5, y, 75, y);

  // 2. Detalle con ITBIS por línea
  const tableStartY = y + 4;
  autoTable(doc, {
    startY: tableStartY,
    margin: { left: 5, right: 5 },
    head: [['DESCRIPCION', 'ITBIS', 'VALOR']],
    body: buildInvoiceRows(cart, totals.taxRate),
    theme: 'plain',
    styles: { fontSize: 7, cellPadding: 1 },
    headStyles: { fontStyle: 'bold', textColor: [0, 0, 0] },
    columnStyles: {
      0: { cellWidth: 40 },
      1: { cellWidth: 15, halign: 'right' },
      2: { cellWidth: 15, halign: 'right' }
    }
  });

  // 3. Totales
  let finalY = getLastTableY(doc, tableStartY) + 5;
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.text('Subtotal', 45, finalY);
  doc.text(totals.subtotal.toFixed(2), 75, finalY, { align: 'right' });

  finalY += 4;
  doc.text(taxLabel(commonTaxRate(cart.map(i => i.tax_rate), totals.taxRate)), 45, finalY);
  doc.text(totals.tax.toFixed(2), 75, finalY, { align: 'right' });

  finalY += 4;
  doc.setFont('helvetica', 'bold');
  doc.text('Total', 45, finalY);
  doc.text(totals.total.toFixed(2), 75, finalY, { align: 'right' });

  // 4. Pago
  finalY += 8;
  doc.setFont('helvetica', 'normal');
  doc.text(PAYMENT_LABELS[paymentMethod], 5, finalY);
  doc.text((received ?? totals.total).toFixed(2), 75, finalY, { align: 'right' });

  finalY += 4;
  doc.text('CAMBIO', 5, finalY);
  doc.text((change ?? 0).toFixed(2), 75, finalY, { align: 'right' });

  finalY += 10;
  doc.text(store?.footer || 'Gracias por su compra, vuelva pronto', centerX, finalY, { align: 'center' });

  // 5. Pie
  finalY += 8;
  doc.line(5, finalY, 75, finalY);
  finalY += 4;
  doc.text(store?.rnc ? `RNC: ${store.rnc}` : 'NIF: 123456000000002', 5, finalY);
  finalY += 4;
  doc.text(`TRANSACCION NRO.: ${saleId.slice(0, 8).toUpperCase()}`, 5, finalY);

  const fileName = `Factura_${ncf}.pdf`;
  doc.save(fileName);
  return { fileName };
};
