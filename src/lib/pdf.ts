import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Order, ShopSettings, Customer } from '../types';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { formatPrice } from './utils';

export async function generateThermalReceipt(order: Order, shop: ShopSettings, customer: Customer | undefined) {
  // Thermal paper is usually 58mm or 80mm. 
  // 80mm = ~226pt
  const doc = new jsPDF({
    unit: 'mm',
    format: [80, 200] // Width 80mm, dynamic height
  });

  const width = doc.internal.pageSize.getWidth();
  let y = 10;

  // Header
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text(shop.name.toUpperCase(), width / 2, y, { align: 'center' });
  y += 7;

  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  if (shop.address) {
    const splitAddr = doc.splitTextToSize(shop.address, width - 10);
    doc.text(splitAddr, width / 2, y, { align: 'center' });
    y += (splitAddr.length * 4);
  }
  if (shop.phone) {
    doc.text(`Tel: ${shop.phone}`, width / 2, y, { align: 'center' });
    y += 4;
  }
  y += 2;

  doc.setLineWidth(0.1);
  doc.line(5, y, width - 5, y);
  y += 5;

  // Order Info
  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.text(`RECU DE VENTE #${order.matricule || order.id.substring(0, 8)}`, 5, y);
  y += 5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  const orderDate = order.createdAt?.toDate ? order.createdAt.toDate() : (order.createdAt instanceof Date ? order.createdAt : new Date());
  doc.text(`Date: ${format(orderDate, 'dd/MM/yyyy HH:mm', { locale: fr })}`, 5, y);
  y += 4;
  doc.text(`Client: ${customer?.name || order.customerName}`, 5, y);
  y += 2;

  // Items Table
  const priceFormatter = new Intl.NumberFormat('de-DE');
  const tableData = order.items.map(item => [
    item.name,
    item.quantity.toString(),
    priceFormatter.format(item.price),
    priceFormatter.format(item.quantity * item.price)
  ]);

  autoTable(doc, {
    startY: y + 2,
    head: [['Art', 'Qté', 'Prix', 'Total']],
    body: tableData,
    theme: 'plain',
    styles: { fontSize: 7, cellPadding: 1 },
    headStyles: { fontStyle: 'bold', fillColor: [240, 240, 240], textColor: [0, 0, 0] },
    margin: { left: 5, right: 5 },
    columnStyles: {
      0: { cellWidth: 'auto' },
      1: { cellWidth: 10, halign: 'center' },
      2: { cellWidth: 15, halign: 'right' },
      3: { cellWidth: 18, halign: 'right' }
    },
    didDrawPage: (data: any) => {
        y = data.cursor.y;
    }
  });

  y += 5;

  // Totals
  const subtotal = order.items.reduce((acc, curr) => acc + (curr.price * curr.quantity), 0);
  
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.text('SOUS-TOTAL:', 5, y);
  doc.text(formatPrice(subtotal), width - 5, y, { align: 'right' });
  y += 4;

  if (order.discount && order.discount > 0) {
    doc.text('REMISE:', 5, y);
    doc.text('- ' + formatPrice(order.discount), width - 5, y, { align: 'right' });
    y += 4;
  }

  doc.line(5, y, width - 5, y);
  y += 5;
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text('TOTAL NET:', 5, y);
  doc.text(formatPrice(order.totalAmount), width - 5, y, { align: 'right' });
  y += 8;

  // Footer
  doc.setFontSize(8);
  doc.setFont('helvetica', 'italic');
  doc.text('Merci de votre confiance !', width / 2, y, { align: 'center' });
  y += 4;
  doc.text('A bientôt chez ' + shop.name, width / 2, y, { align: 'center' });

  // Save/Download
  const filename = `recu_${order.matricule || order.id.substring(0,8)}.pdf`;
  doc.save(filename);
  
  return doc.output('blob');
}
