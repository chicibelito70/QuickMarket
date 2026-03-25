import React, { useState, useEffect } from 'react';
import { FileText, Download, Filter, Calendar, Table as TableIcon, FilePieChart, Loader2, TrendingUp, ShoppingBag, DollarSign, Package, AlertCircle } from 'lucide-react';
import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import 'jspdf-autotable';
import { supabase } from '../lib/supabase';

const Reports = () => {
  const [reportType, setReportType] = useState('sales');
  const [loading, setLoading] = useState(true);
  const [sales, setSales] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [startDate, setStartDate] = useState(new Date(new Date().setDate(new Date().getDate() - 7)).toISOString().split('T')[0]);
  const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);

  useEffect(() => {
    fetchReportData();
  }, [reportType, startDate, endDate]);

  const fetchReportData = async () => {
    setLoading(true);
    try {
      if (reportType === 'sales') {
        let query = supabase.from('sales').select('*');
        if (startDate) query = query.gte('created_at', `${startDate}T00:00:00`);
        if (endDate) query = query.lte('created_at', `${endDate}T23:59:59`);
        const { data, error } = await query.order('created_at', { ascending: false });
        if (error) throw error;
        setSales(data || []);
      } else {
        const { data, error } = await supabase.from('products').select('*').order('stock', { ascending: true });
        if (error) throw error;
        setProducts(data || []);
      }
    } catch (err) {
      console.error('Error fetching report data:', err);
    } finally {
      setLoading(false);
    }
  };

  const getSummary = () => {
    const totalRevenue = sales.reduce((acc, s) => acc + (Number(s.total_amount) || 0), 0);
    const totalTransactions = sales.length;
    const avgTicket = totalTransactions > 0 ? totalRevenue / totalTransactions : 0;
    return { totalRevenue, totalTransactions, avgTicket };
  };

  const summary = getSummary();

  const exportToExcel = () => {
    const data = reportType === 'sales' ? sales : products;
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, reportType === 'sales' ? "Ventas" : "Inventario");
    XLSX.writeFile(wb, `Reporte_${reportType}_${startDate}_a_${endDate}.xlsx`);
  };

  const exportToPDF = () => {
    const doc = new jsPDF();
    doc.setFontSize(18);
    doc.text(`Reporte de ${reportType === 'sales' ? 'Ventas' : 'Inventario'} - QuickMarket`, 14, 20);
    doc.setFontSize(10);
    doc.text(`Rango: ${startDate} al ${endDate}`, 14, 28);
    
    const head = reportType === 'sales' 
      ? [['ID', 'Fecha', 'Total', 'Mecanismo']] 
      : [['Producto', 'SKU', 'Stock', 'Precio']];
      
    const body = reportType === 'sales'
      ? sales.map(s => [s.id.slice(0, 8), new Date(s.created_at).toLocaleString(), `$${s.total_amount.toFixed(2)}`, s.payment_method])
      : products.map(p => [p.name, p.sku, p.stock, `$${p.price.toFixed(2)}`]);

    (doc as any).autoTable({
      startY: 35,
      head: head,
      body: body,
      headStyles: { fillColor: [37, 99, 235], fontWeight: 'bold' },
    });
    doc.save(`Reporte_${reportType}.pdf`);
  };

  return (
    <div className="p-4 lg:p-8 flex flex-col gap-6 transition-colors duration-300">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white uppercase tracking-tight">Análisis de Negocio</h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm font-medium italic">Datos actualizados en tiempo real</p>
        </div>
        <div className="flex gap-2">
            <button 
                onClick={exportToExcel}
                className="bg-emerald-600 text-white p-2 rounded-lg hover:bg-emerald-700 shadow-lg shadow-emerald-500/20"
                title="Exportar Excel"
            >
                <TableIcon size={20} />
            </button>
            <button 
                onClick={exportToPDF}
                className="bg-rose-600 text-white p-2 rounded-lg hover:bg-rose-700 shadow-lg shadow-rose-500/20"
                title="Exportar PDF"
            >
                <Download size={20} />
            </button>
        </div>
      </div>

      {/* Summary Cards */}
      {reportType === 'sales' && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm transition-transform hover:scale-[1.02]">
            <div className="flex justify-between items-start mb-2">
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Ingresos Totales</span>
              <div className="p-2 bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 rounded-lg"><TrendingUp size={16} /></div>
            </div>
            <div className="text-2xl font-black text-slate-900 dark:text-white">${summary.totalRevenue.toFixed(2)}</div>
            <div className="text-[10px] text-slate-400 font-bold mt-1">Bruto en periodo seleccionado</div>
          </div>
          
          <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm transition-transform hover:scale-[1.02]">
            <div className="flex justify-between items-start mb-2">
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Transacciones</span>
              <div className="p-2 bg-blue-100 dark:bg-blue-900/30 text-blue-600 rounded-lg"><ShoppingBag size={16} /></div>
            </div>
            <div className="text-2xl font-black text-slate-900 dark:text-white">{summary.totalTransactions}</div>
            <div className="text-[10px] text-slate-400 font-bold mt-1">Ventas realizadas con éxito</div>
          </div>

          <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm transition-transform hover:scale-[1.02]">
            <div className="flex justify-between items-start mb-2">
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Ticket Promedio</span>
              <div className="p-2 bg-amber-100 dark:bg-amber-900/30 text-amber-600 rounded-lg"><DollarSign size={16} /></div>
            </div>
            <div className="text-2xl font-black text-slate-900 dark:text-white">${summary.avgTicket.toFixed(2)}</div>
            <div className="text-[10px] text-slate-400 font-bold mt-1">Gasto medio por cliente</div>
          </div>
        </div>
      )}

      {/* Filters and Switch */}
      <div className="flex flex-col lg:flex-row gap-4">
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col gap-4 min-w-[280px]">
          <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest">Tipo de Reporte</h3>
          <div className="grid grid-cols-2 lg:grid-cols-1 gap-2">
            <button 
              onClick={() => setReportType('sales')}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-bold transition-all uppercase tracking-tight ${
                reportType === 'sales' ? 'bg-primary-600 text-white' : 'bg-slate-50 dark:bg-slate-800/50 text-slate-500'
              }`}
            >
              <FilePieChart size={18} />
              Ventas
            </button>
            <button 
              onClick={() => setReportType('inventory')}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-bold transition-all uppercase tracking-tight ${
                reportType === 'inventory' ? 'bg-primary-600 text-white' : 'bg-slate-50 dark:bg-slate-800/50 text-slate-500'
              }`}
            >
              <Package size={18} />
              Inventario
            </button>
          </div>
        </div>

        <div className="flex-1 bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col sm:flex-row items-end gap-4">
          <div className="w-full sm:flex-1 space-y-2">
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Fecha Inicial</label>
            <input 
                type="date" 
                value={startDate} 
                onChange={(e) => setStartDate(e.target.value)} 
                className="w-full bg-slate-50 dark:bg-slate-800 border dark:border-slate-700 rounded-xl p-2.5 text-sm dark:text-white font-bold" 
            />
          </div>
          <div className="w-full sm:flex-1 space-y-2">
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Fecha Final</label>
            <input 
                type="date" 
                value={endDate} 
                onChange={(e) => setEndDate(e.target.value)} 
                className="w-full bg-slate-50 dark:bg-slate-800 border dark:border-slate-700 rounded-xl p-2.5 text-sm dark:text-white font-bold" 
            />
          </div>
          <button 
            onClick={fetchReportData} 
            className="w-full sm:w-fit bg-slate-900 dark:bg-slate-700 text-white px-6 py-2.5 rounded-xl font-black text-xs uppercase"
          >
            Filtrar
          </button>
        </div>
      </div>

      {/* Main Table View */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden flex-1 flex flex-col">
        <div className="p-4 border-b dark:border-slate-800 flex justify-between items-center bg-slate-50 dark:bg-slate-800/20">
            <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">
                {reportType === 'sales' ? 'Historial de Transacciones' : 'Estado Crítico de Inventario'}
            </span>
            <span className="text-[10px] font-black text-primary-600">{loading ? '...' : (reportType === 'sales' ? sales.length : products.length)} RESULTADOS</span>
        </div>

        {loading ? (
            <div className="p-20 flex justify-center"><Loader2 className="animate-spin text-primary-600" size={40} /></div>
        ) : (
            <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50/50 dark:bg-slate-800/40 text-slate-400 font-bold uppercase text-[9px] tracking-widest">
                        {reportType === 'sales' ? (
                            <tr>
                                <th className="px-6 py-4">Ref. INV</th>
                                <th className="px-6 py-4">Fecha / Hora</th>
                                <th className="px-6 py-4">Cliente</th>
                                <th className="px-6 py-4 text-center">Pago</th>
                                <th className="px-6 py-4 text-right">Monto</th>
                            </tr>
                        ) : (
                            <tr>
                                <th className="px-6 py-4">Producto</th>
                                <th className="px-6 py-4">SKU</th>
                                <th className="px-6 py-4 text-center">Stock Act.</th>
                                <th className="px-6 py-4 text-center">Min. Sug.</th>
                                <th className="px-6 py-4 text-right">Estatus</th>
                            </tr>
                        )}
                    </thead>
                    <tbody className="divide-y dark:divide-slate-800">
                        {reportType === 'sales' ? (
                            sales.map(s => (
                                <tr key={s.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                                    <td className="px-6 py-4 font-mono text-[10px] font-bold text-slate-400">#INV-{s.id.slice(-6).toUpperCase()}</td>
                                    <td className="px-6 py-4 dark:text-slate-300 font-medium">{new Date(s.created_at).toLocaleString()}</td>
                                    <td className="px-6 py-4 font-bold dark:text-slate-200">{s.customer_name || 'MOSTRADOR'}</td>
                                    <td className="px-6 py-4 text-center">
                                        <span className="px-2 py-1 bg-slate-100 dark:bg-slate-800 text-slate-500 rounded text-[9px] font-bold uppercase">{s.payment_method}</span>
                                    </td>
                                    <td className="px-6 py-4 text-right font-black dark:text-white">${Number(s.total_amount).toFixed(2)}</td>
                                </tr>
                            ))
                        ) : (
                            products.map(p => (
                                <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                                    <td className="px-6 py-4 font-bold dark:text-white">{p.name}</td>
                                    <td className="px-6 py-4 font-mono text-xs text-slate-400">{p.sku}</td>
                                    <td className="px-6 py-4 text-center">
                                        <span className={`font-black ${p.stock <= p.min_stock ? 'text-red-600' : 'text-slate-600 dark:text-slate-400'}`}>
                                            {p.stock}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4 text-center text-slate-400 font-bold">{p.min_stock}</td>
                                    <td className="px-6 py-4 text-right">
                                        {p.stock <= 0 ? (
                                            <span className="flex items-center justify-end gap-1 text-red-600 font-black text-[10px] uppercase"><AlertCircle size={14} /> AGOTADO</span>
                                        ) : p.stock <= p.min_stock ? (
                                            <span className="text-amber-500 font-black text-[10px] uppercase">Bajo Stock</span>
                                        ) : (
                                            <span className="text-emerald-500 font-black text-[10px] uppercase">Saludable</span>
                                        )}
                                    </td>
                                </tr>
                            ))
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
