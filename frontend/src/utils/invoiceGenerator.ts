import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { CartItem } from '../store/useBillingStore';
import type { PaymentMethod } from '../types';
import { formatTaxRate } from '../lib/tax';
import { getLastTableY } from './pdf';

export const generateInvoicePDF = (cart: CartItem[], totals: { subtotal: number, tax: number, total: number, taxRate: number }, saleId: string, paymentMethod: PaymentMethod) => {
export const generateInvoicePDF = (
  cart: Product[], 
  totals: { subtotal: number, tax: number, total: number }, 
  saleId: string, 
  paymentMethod: string,
  invoiceType: 'consumidor' | 'fiscal' | 'normal' = 'normal',
  ncf: string = 'T-0000001',
  received?: number,
  change?: number,
  customer?: { name?: string, rnc?: string }
) => {
  const doc = new jsPDF({
    unit: 'mm',
    format: [80, 280] // Extra height for customer data
  });

  const centerX = 40;
  let currY = 10;

  // 1. Header (Nombre y Dirección)
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('QUICK MARKET', centerX, currY, { align: 'center' });
  
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  currY += 5;
  doc.text('Calle Falsa 123, Ciudad', centerX, currY, { align: 'center' });
  currY += 4;
  doc.text('Tel: 099-999-999', centerX, currY, { align: 'center' });
  
  if (invoiceType !== 'normal') {
    currY += 6;
    doc.text('Dirección General de Impuestos Internos', centerX, currY, { align: 'center' });
    currY += 4;
    doc.text('RNC: 401506254', centerX, currY, { align: 'center' });
    currY += 4;
    doc.text('RES DGII: 23-2009 DEL 06/ABRIL/2009', centerX, currY, { align: 'center' });
    
    currY += 6;
    doc.setFont('helvetica', 'bold');
    doc.text('COMPROBANTE AUTORIZADO POR DGII', centerX, currY, { align: 'center' });
  }
  
  currY += 8;
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  const now = new Date();
  
  // Force Dominican Republic Timezone
  const dateStr = now.toLocaleDateString('es-DO', { timeZone: 'America/Santo_Domingo' });
  const timeStr = now.toLocaleTimeString('es-DO', { timeZone: 'America/Santo_Domingo', hour12: true });
  
  doc.text(`${dateStr}  ${timeStr}`, 5, currY);
  
  currY += 5;
  doc.text('NIF: 123456000000002', 5, currY);
  currY += 5;
  // Label as NCF only if not a normal ticket
  const ncfLabel = invoiceType === 'normal' ? 'Ticket' : 'NCF';
  const fullNcf = invoiceType === 'normal' ? ncf : ('00000000' + ncf);
  doc.text(`${ncfLabel}: ${fullNcf}`, 5, currY);

  if (customer && (customer.name || customer.rnc)) {
    currY += 5;
    doc.line(5, currY, 75, currY);
    currY += 4;
    doc.setFont('helvetica', 'bold');
    if (customer.name) {
      doc.text(`CLIENTE: ${customer.name.toUpperCase()}`, 5, currY);
      currY += 4;
    }
    if (customer.rnc) {
      doc.text(`RNC/CED: ${customer.rnc}`, 5, currY);
      currY += 4;
    }
    doc.setFont('helvetica', 'normal');
  }

  currY += 2;
  doc.line(5, currY, 75, currY);
  
  currY += 5;
  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  const typeLabel = 
    invoiceType === 'fiscal' ? 'FACTURA PARA CREDITO FISCAL' : 
    invoiceType === 'consumidor' ? 'FACTURA PARA CONSUMIDOR FINAL' : 
    'TICKET DE VENTA (NO FISCAL)';
  doc.text(typeLabel, centerX, currY, { align: 'center' });
  currY += 2;
  doc.line(5, currY, 75, currY);

  // 2. Table with ITBIS (18%) column
  const tableData = cart.map(item => {
    const itemTotal = (item.price * (item.quantity ?? 0));
    const itbis = itemTotal - (itemTotal / 1.18);
    return [
      item.name,
      itbis.toFixed(2),
      itemTotal.toFixed(2)
    ];
  });

  autoTable(doc, {
    startY: 45,
  (doc as any).autoTable({
    startY: currY + 4,
    margin: { left: 5, right: 5 },
    head: [['DESCRIPCION', 'ITBIS', 'VALOR']],
    body: tableData,
    theme: 'plain',
    styles: { fontSize: 7, cellPadding: 1 },
    headStyles: { fontStyle: 'bold', textColor: [0, 0, 0] },
    columnStyles: {
      0: { cellWidth: 40 },
      1: { cellWidth: 15, halign: 'right' },
      2: { cellWidth: 15, halign: 'right' }
    }
  });

  const finalY = getLastTableY(doc, 45) + 5;
  let finalY = (doc as any).lastAutoTable.finalY + 5;

  // 3. Totals Breakdown
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  
  doc.text(`IVA (${formatTaxRate(totals.taxRate)}):`, 45, totalsY + 4);
  doc.text(`$${totals.tax.toFixed(2)}`, 75, totalsY + 4, { align: 'right' });

  // Divider before total
  doc.line(40, totalsY + 6, 75, totalsY + 6);

  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text(`TOTAL:`, 45, totalsY + 12);
  doc.text(`$${totals.total.toFixed(2)}`, 75, totalsY + 12, { align: 'right' });
  doc.text('Subtotal', 45, finalY);
  doc.text(`${totals.subtotal.toFixed(2)}`, 75, finalY, { align: 'right' });
  
  finalY += 4;
  doc.text('ITBIS 18.00%', 45, finalY);
  doc.text(`${totals.tax.toFixed(2)}`, 75, finalY, { align: 'right' });
  
  finalY += 4;
  doc.setFont('helvetica', 'bold');
  doc.text('Total', 45, finalY);
  doc.text(`${totals.total.toFixed(2)}`, 75, finalY, { align: 'right' });

  // 4. Payment Info
  finalY += 8;
  doc.setFont('helvetica', 'normal');
  const methodLabel = paymentMethod === 'cash' ? 'Efectivo' : paymentMethod === 'card' ? 'Tarjeta' : 'Transferencia';
  doc.text(methodLabel, 5, finalY);
  doc.text(`${(received ?? totals.total).toFixed(2)}`, 75, finalY, { align: 'right' });
  
  finalY += 4;
  doc.text('CAMBIO', 5, finalY);
  doc.text(`${(change ?? 0).toFixed(2)}`, 75, finalY, { align: 'right' });

  finalY += 10;
  doc.text('Gracias por su compra, vuelva pronto', centerX, finalY, { align: 'center' });

  // 5. Footer Details
  finalY += 8;
  doc.line(5, finalY, 75, finalY);
  finalY += 4;
  doc.text('NIF: 123456000000002', 5, finalY);
  finalY += 4;
  doc.text(`TRANSACCION NRO.: ${saleId.split('-')[1] || saleId}`, 5, finalY);
  doc.text(`V: 1.00 XXX`, 75, finalY, { align: 'right' });

  // Trigger PDF download
  const fileName = `Factura_${ncf}.pdf`;
  doc.save(fileName);

  return { fileName };
};

