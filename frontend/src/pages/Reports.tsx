import React, { useState } from 'react';
import { FileText, Download, Filter, Calendar, Table as TableIcon, FilePieChart } from 'lucide-react';
import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import 'jspdf-autotable';

const Reports = () => {
  const [reportType, setReportType] = useState('sales');
  
  const mockSales = [
    { id: '1', date: '2026-03-24 10:00', items: 3, total: 15.50, method: 'Efectivo' },
    { id: '2', date: '2026-03-24 11:30', items: 1, total: 2.10, method: 'Tarjeta' },
    { id: '3', date: '2026-03-24 12:45', items: 5, total: 42.00, method: 'Efectivo' },
  ];

  const exportToExcel = () => {
    const ws = XLSX.utils.json_to_sheet(mockSales);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Ventas");
    XLSX.writeFile(wb, `Reporte_Ventas_${new Date().toLocaleDateString()}.xlsx`);
  };

  const exportToPDF = () => {
    const doc = new jsPDF();
    doc.text('Reporte de Ventas - QuickMarket', 14, 15);
    (doc as any).autoTable({
      startY: 20,
      head: [['ID', 'Fecha', 'Items', 'Total', 'Método']],
      body: mockSales.map(s => [s.id, s.date, s.items, `$${s.total.toFixed(2)}`, s.method]),
    });
    doc.save(`Reporte_Ventas_${new Date().toLocaleDateString()}.pdf`);
  };

  return (
    <div className="p-4 lg:p-8 flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Reportes y Exportación</h1>
        <p className="text-slate-500 text-sm">Genera informes detallados de tu minimarket</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm flex flex-col gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-primary-50 text-primary-600 rounded-lg">
              <FilePieChart size={24} />
            </div>
            <h3 className="font-bold text-slate-800">Tipo de Reporte</h3>
          </div>
          <div className="flex flex-col gap-2">
            <button 
              onClick={() => setReportType('sales')}
              className={`text-left px-4 py-3 rounded-lg text-sm font-medium transition-all ${
                reportType === 'sales' ? 'bg-primary-600 text-white' : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
              }`}
            >
              Reporte de Ventas
            </button>
            <button 
              onClick={() => setReportType('inventory')}
              className={`text-left px-4 py-3 rounded-lg text-sm font-medium transition-all ${
                reportType === 'inventory' ? 'bg-primary-600 text-white' : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
              }`}
            >
              Estado de Inventario
            </button>
            <button 
              onClick={() => setReportType('logs')}
              className={`text-left px-4 py-3 rounded-lg text-sm font-medium transition-all ${
                reportType === 'logs' ? 'bg-primary-600 text-white' : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
              }`}
            >
              Logs de Actividad
            </button>
          </div>
        </div>

        <div className="md:col-span-2 bg-white p-6 rounded-xl border border-slate-200 shadow-sm flex flex-col gap-6">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <h3 className="font-bold text-slate-800 text-lg">Configuración del Reporte</h3>
            <div className="flex gap-2">
              <button 
                onClick={exportToExcel}
                className="flex items-center gap-2 bg-green-600 text-white px-4 py-2 rounded-lg text-sm font-bold hover:bg-green-700 transition-all shadow-md shadow-green-100"
              >
                <TableIcon size={18} />
                Excel
              </button>
              <button 
                onClick={exportToPDF}
                className="flex items-center gap-2 bg-red-600 text-white px-4 py-2 rounded-lg text-sm font-bold hover:bg-red-700 transition-all shadow-md shadow-red-100"
              >
                <FileText size={18} />
                PDF
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Fecha Inicio</label>
              <div className="relative">
                <Calendar className="absolute left-3 top-2.5 text-slate-400" size={18} />
                <input type="date" className="pl-10 pr-4 py-2 w-full border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-primary-500" />
              </div>
            </div>
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Fecha Fin</label>
              <div className="relative">
                <Calendar className="absolute left-3 top-2.5 text-slate-400" size={18} />
                <input type="date" className="pl-10 pr-4 py-2 w-full border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-primary-500" />
              </div>
            </div>
          </div>

          <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Filter size={20} className="text-slate-400" />
              <span className="text-sm font-medium text-slate-600">Filtros Avanzados</span>
            </div>
            <button className="text-primary-600 text-sm font-bold">Configurar</button>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-100 font-bold text-slate-800">
          Vista Previa del Reporte
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-500 font-semibold uppercase text-xs">
              <tr>
                <th className="px-6 py-4">ID Transacción</th>
                <th className="px-6 py-4">Fecha/Hora</th>
                <th className="px-6 py-4">Items</th>
                <th className="px-6 py-4">Total</th>
                <th className="px-6 py-4">Método</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {mockSales.map(sale => (
                <tr key={sale.id} className="hover:bg-slate-50 transition-colors">
                  <td className="px-6 py-4 font-mono">#SAL-{sale.id}</td>
                  <td className="px-6 py-4 text-slate-600">{sale.date}</td>
                  <td className="px-6 py-4 text-slate-600">{sale.items} items</td>
                  <td className="px-6 py-4 font-bold text-slate-900">${sale.total.toFixed(2)}</td>
                  <td className="px-6 py-4">
                    <span className="px-2 py-1 bg-slate-100 rounded text-[10px] font-bold uppercase">{sale.method}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default Reports;
