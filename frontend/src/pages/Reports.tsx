import React, { useState, useEffect } from 'react';
import { FileText, Download, Filter, Calendar, Table as TableIcon, FilePieChart, Loader2 } from 'lucide-react';
import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import 'jspdf-autotable';
import { supabase } from '../lib/supabase';

const Reports = () => {
  const [reportType, setReportType] = useState('sales');
  const [loading, setLoading] = useState(true);
  const [sales, setSales] = useState<any[]>([]);
  const [startDate, setStartDate] = useState(new Date(new Date().setDate(new Date().getDate() - 7)).toISOString().split('T')[0]);
  const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);

  useEffect(() => {
    fetchReportData();
  }, [reportType, startDate, endDate]);

  const fetchReportData = async () => {
    setLoading(true);
    try {
      let query = supabase.from('sales').select('*');
      
      if (startDate) query = query.gte('created_at', `${startDate}T00:00:00`);
      if (endDate) query = query.lte('created_at', `${endDate}T23:59:59`);

      const { data, error } = await query.order('created_at', { ascending: false });

      if (error) throw error;
      setSales(data || []);
    } catch (err) {
      console.error('Error fetching report data:', err);
    } finally {
      setLoading(false);
    }
  };

  const exportToExcel = () => {
    const ws = XLSX.utils.json_to_sheet(sales);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Ventas");
    XLSX.writeFile(wb, `Reporte_Ventas_${startDate}_a_${endDate}.xlsx`);
  };

  const exportToPDF = () => {
    const doc = new jsPDF();
    doc.setFontSize(18);
    doc.text('Reporte de Ventas - QuickMarket', 14, 20);
    doc.setFontSize(10);
    doc.text(`Rango: ${startDate} al ${endDate}`, 14, 28);
    
    (doc as any).autoTable({
      startY: 35,
      head: [['ID', 'Fecha', 'Total', 'Impuesto']],
      body: sales.map(s => [
        s.id.slice(0, 8), 
        new Date(s.created_at).toLocaleString(), 
        `$${s.total_amount.toFixed(2)}`, 
        `$${(s.tax_amount || 0).toFixed(2)}`
      ]),
      headStyles: { fillColor: [37, 99, 235], fontWeight: 'bold' },
      alternateRowStyles: { fillColor: [248, 250, 252] }
    });
    doc.save(`Reporte_Ventas_${startDate}_${endDate}.pdf`);
  };

  return (
    <div className="p-4 lg:p-8 flex flex-col gap-6 transition-colors duration-300">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white leading-tight">Reportes Administrativos</h1>
        <p className="text-slate-500 dark:text-slate-400 text-sm font-medium">Exportación de datos y auditoría de transacciones</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col gap-4 transition-colors duration-300">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-primary-50 dark:bg-primary-900/20 text-primary-600 dark:text-primary-400 rounded-lg">
              <FilePieChart size={24} />
            </div>
            <h3 className="font-bold text-slate-800 dark:text-white tracking-tight">Seleccionar Reporte</h3>
          </div>
          <div className="flex flex-col gap-2">
            <button 
              onClick={() => setReportType('sales')}
              className={`text-left px-4 py-3 rounded-xl text-xs font-bold transition-all uppercase tracking-widest ${
                reportType === 'sales' ? 'bg-primary-600 text-white shadow-lg shadow-primary-200 dark:shadow-none' : 'bg-slate-50 dark:bg-slate-800/50 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              Registro de Ventas
            </button>
          </div>
          <p className="text-slate-400 dark:text-slate-500 text-[10px] font-medium leading-relaxed">Próximamente: Reportes de inventario y actividad de usuarios.</p>
        </div>

        <div className="md:col-span-2 bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col gap-6 transition-colors duration-300">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <h3 className="font-bold text-slate-800 dark:text-white text-lg uppercase text-xs tracking-widest">Parámetros del Reporte</h3>
            <div className="flex gap-2">
              <button 
                onClick={exportToExcel}
                disabled={sales.length === 0}
                className="flex items-center gap-2 bg-green-600 text-white px-4 py-2.5 rounded-xl text-xs font-bold hover:bg-green-700 transition-all shadow-lg shadow-green-100 disabled:opacity-30 disabled:shadow-none"
              >
                <TableIcon size={16} />
                EXCEL
              </button>
              <button 
                onClick={exportToPDF}
                disabled={sales.length === 0}
                className="flex items-center gap-2 bg-red-600 text-white px-4 py-2.5 rounded-xl text-xs font-bold hover:bg-red-700 transition-all shadow-lg shadow-red-100 disabled:opacity-30 disabled:shadow-none"
              >
                <FileText size={16} />
                PDF
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest ml-1">Fecha Inicio</label>
              <div className="relative">
                <Calendar className="absolute left-3 top-2.5 text-slate-400 dark:text-slate-500" size={18} />
                <input 
                  type="date" 
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="pl-10 pr-4 py-2.5 w-full border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:ring-2 focus:ring-primary-500 outline-none transition-all text-slate-900 dark:text-white bg-white dark:bg-slate-800 font-bold" 
                />
              </div>
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest ml-1">Fecha Fin</label>
              <div className="relative">
                <Calendar className="absolute left-3 top-2.5 text-slate-400 dark:text-slate-500" size={18} />
                <input 
                  type="date" 
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="pl-10 pr-4 py-2.5 w-full border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:ring-2 focus:ring-primary-500 outline-none transition-all text-slate-900 dark:text-white bg-white dark:bg-slate-800 font-bold" 
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden min-h-[300px] flex flex-col transition-colors duration-300">
        <div className="p-4 border-b border-slate-100 dark:border-slate-800 font-bold text-slate-800 dark:text-slate-200 uppercase text-xs tracking-widest bg-slate-50 dark:bg-slate-800/50 flex justify-between">
          <span>Vista Previa del Reporte</span>
          <span>Resultados: {sales.length}</span>
        </div>
        
        {loading ? (
          <div className="flex-1 flex items-center justify-center p-20">
            <Loader2 className="animate-spin text-primary-600" size={40} />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-500 dark:text-slate-400 font-semibold uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="px-6 py-4">ID Transacción</th>
                  <th className="px-6 py-4">Fecha / Hora</th>
                  <th className="px-6 py-4">Monto Total</th>
                  <th className="px-6 py-4">Impuestos</th>
                  <th className="px-6 py-4">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {sales.length > 0 ? sales.map(sale => (
                  <tr key={sale.id} className="hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
                    <td className="px-6 py-4 font-mono text-xs font-bold text-slate-400 dark:text-slate-500">#INV-{sale.id.slice(-6).toUpperCase()}</td>
                    <td className="px-6 py-4 text-slate-600 dark:text-slate-400 font-medium">{new Date(sale.created_at).toLocaleString()}</td>
                    <td className="px-6 py-4 font-black text-slate-900 dark:text-white">${sale.total_amount.toFixed(2)}</td>
                    <td className="px-6 py-4 font-medium text-slate-400 dark:text-slate-500">${(sale.tax_amount || 0).toFixed(2)}</td>
                    <td className="px-6 py-4">
                      <span className="px-2 py-1 bg-green-100 dark:bg-green-950/30 text-green-700 dark:text-green-400 rounded text-[10px] font-black uppercase tracking-wider">Completado</span>
                    </td>
                  </tr>
                )) : (
                  <tr>
                    <td colSpan={5} className="px-6 py-20 text-center text-slate-400 italic">
                      No se encontraron registros para este periodo.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default Reports;
