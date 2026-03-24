import { jsPDF } from 'jspdf';
import 'jspdf-autotable';
import { CartItem } from '../store/useBillingStore';

export const generateInvoicePDF = (cart: CartItem[], totals: { subtotal: number, tax: number, total: number }, saleId: string) => {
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
  doc.text(`Fecha: ${new Date().toLocaleString()}`, 5, 40);

  // Table
  const tableData = cart.map(item => [
    item.name,
    item.quantity.toString(),
    `$${(item.price * item.quantity).toFixed(2)}`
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

  // Totals
  doc.text(`Subtotal:`, 45, finalY);
  doc.text(`$${totals.subtotal.toFixed(2)}`, 75, finalY, { align: 'right' });
  
  doc.text(`IVA (15%):`, 45, finalY + 4);
  doc.text(`$${totals.tax.toFixed(2)}`, 75, finalY + 4, { align: 'right' });

  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text(`TOTAL:`, 45, finalY + 10);
  doc.text(`$${totals.total.toFixed(2)}`, 75, finalY + 10, { align: 'right' });

  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.text('¡Gracias por su compra!', 40, finalY + 20, { align: 'center' });

  doc.save(`Factura_${saleId.slice(0, 8)}.pdf`);
};
