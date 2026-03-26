import { jsPDF } from 'jspdf';
import 'jspdf-autotable';
import { Product } from '../store/useBillingStore';

export const generateInvoicePDF = (cart: Product[], totals: { subtotal: number, tax: number, total: number }, saleId: string, paymentMethod: string) => {
  const doc = new jsPDF({
    unit: 'mm',
    format: [80, 200] // Thermal printer format (80mm width)
  });

  // Header
  doc.setFontSize(16);
  doc.text('QUICK MARKET', 40, 10, { align: 'center' });
  doc.setFontSize(10);
  doc.text('RUC: 123456789001', 40, 15, { align: 'center' });
  doc.text('Calle Falsa 123, Ciudad', 40, 20, { align: 'center' });
  doc.text('Tel: 099-999-999', 40, 25, { align: 'center' });

  doc.line(5, 30, 75, 30);

  // Sale ID & Date
  doc.setFontSize(8);
  doc.text(`Factura #: ${saleId.slice(0, 8).toUpperCase()}`, 5, 35);
  doc.text(`Fecha/Hora: ${new Date().toLocaleDateString('es-ES')} ${new Date().toLocaleTimeString('es-ES')}`, 5, 40);

  // Table
  const tableData = cart.map(item => [
    item.name,
    (item.quantity ?? 0).toString(),
    `$${(item.price * (item.quantity ?? 0)).toFixed(2)}`
  ]);

  (doc as any).autoTable({
    startY: 45,
    margin: { left: 5, right: 5 },
    head: [['Item', 'Cant', 'Total']],
    body: tableData,
    theme: 'plain',
    styles: { fontSize: 7, cellPadding: 1 },
    headStyles: { fontStyle: 'bold' },
    columnStyles: {
      0: { cellWidth: 40 },
      1: { cellWidth: 10, halign: 'center' },
      2: { cellWidth: 20, halign: 'right' }
    }
  });

  const finalY = (doc as any).lastAutoTable.finalY + 5;

  const totalsY = finalY;
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.text(`Subtotal:`, 45, totalsY);
  doc.text(`$${totals.subtotal.toFixed(2)}`, 75, totalsY, { align: 'right' });
  
  doc.text(`IVA (15%):`, 45, totalsY + 4);
  doc.text(`$${totals.tax.toFixed(2)}`, 75, totalsY + 4, { align: 'right' });

  // Divider before total
  doc.line(40, totalsY + 6, 75, totalsY + 6);

  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text(`TOTAL:`, 45, totalsY + 12);
  doc.text(`$${totals.total.toFixed(2)}`, 75, totalsY + 12, { align: 'right' });
  
  doc.setFontSize(8);
  doc.setFont('helvetica', 'italic');
  const methodLabel = paymentMethod === 'cash' ? 'EFECTIVO' : paymentMethod === 'card' ? 'TARJETA' : 'TRANSFERENCIA';
  doc.text(`Método de Pago: ${methodLabel}`, 40, totalsY + 18, { align: 'center' });

  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.text('¡Gracias por su compra!', 40, totalsY + 28, { align: 'center' });

  // Build date-organized filename: Facturas/YYYY-MM-DD/Factura_XXXXXX.pdf
  const now = new Date();
  const dateFolder = now.toISOString().split('T')[0]; // e.g. "2026-03-26"
  const fileName = `Factura_${saleId.slice(0, 8).toUpperCase()}.pdf`;
  const organizedPath = `Facturas/${dateFolder}/${fileName}`;

  doc.save(organizedPath);

  return { folder: `Facturas/${dateFolder}`, fileName };
};
