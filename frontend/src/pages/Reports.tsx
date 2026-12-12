import { useState, useEffect, useCallback } from 'react';
import { Download, Table as TableIcon, FilePieChart, Loader2, TrendingUp, ShoppingBag, DollarSign, Package } from 'lucide-react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { listSalesWithDetails } from '../services/sales';
import { listProducts } from '../services/products';
import { getErrorMessage } from '../lib/errors';
import { toast } from '../store/useToastStore';
import { ReportTable } from '../components/reports/ReportTable';
import { SaleDetailModal } from '../components/reports/SaleDetailModal';
import { ProductDetailModal } from '../components/reports/ProductDetailModal';
import {
  buildInventoryExcelRows, buildInventoryPdfTable, buildSalesExcelRows, buildSalesPdfTable, salesSummary, toSheetData,
} from '../utils/reportExport';
import type { Product, SaleDetail } from '../types';

type ReportType = 'sales' | 'inventory';

const Reports = () => {
  const [reportType, setReportType] = useState<ReportType>('sales');
  const [loading, setLoading] = useState(true);
  const [sales, setSales] = useState<SaleDetail[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [startDate, setStartDate] = useState(new Date(new Date().setDate(new Date().getDate() - 7)).toISOString().split('T')[0]);
  const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);
  const [selectedSale, setSelectedSale] = useState<SaleDetail | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  const fetchReportData = useCallback(async () => {
    setLoading(true);
    try {
      if (reportType === 'sales') {
        setSales(await listSalesWithDetails({ from: startDate, to: endDate }));
      } else {
        setProducts(await listProducts('stock'));
      }
    } catch (err) {
      console.error('Error fetching report data:', err);
      toast.error(getErrorMessage(err, 'No se pudo cargar el reporte'));
    } finally {
      setLoading(false);
    }
  }, [reportType, startDate, endDate]);

  useEffect(() => {
    fetchReportData();
  }, [fetchReportData]);

  const summary = salesSummary(sales);

  const exportToExcel = async () => {
    const rows = reportType === 'sales' ? buildSalesExcelRows(sales) : buildInventoryExcelRows(products);
    try {
      // Se carga solo al exportar para no agrandar el bundle inicial.
      const { default: writeXlsxFile } = await import('write-excel-file');
      await writeXlsxFile(toSheetData(rows), {
        sheet: reportType === 'sales' ? 'Ventas' : 'Inventario',
        fileName: `Reporte_${reportType}_${startDate}_a_${endDate}.xlsx`,
      });
    } catch (err) {
      console.error('Error exporting Excel:', err);
      toast.error('No se pudo generar el archivo de Excel.');
    }
  };
  const exportToPDF = () => {
    const doc = new jsPDF();
    doc.setFontSize(18);
    doc.text(`Reporte de ${reportType === 'sales' ? 'Ventas' : 'Inventario'} - QuickMarket`, 14, 20);
    doc.setFontSize(10);
    doc.text(`Rango: ${startDate} al ${endDate}`, 14, 28);

    const { head, body } = reportType === 'sales' ? buildSalesPdfTable(sales) : buildInventoryPdfTable(products);
    autoTable(doc, {
      startY: 35,
      head,
      body,
      headStyles: { fillColor: [37, 99, 235], fontStyle: 'bold' },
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
            <ReportTable
              reportType={reportType}
              sales={sales}
              products={products}
              onSelectSale={setSelectedSale}
              onSelectProduct={setSelectedProduct}
            />
        )}
      </div>

      {selectedSale && <SaleDetailModal sale={selectedSale} onClose={() => setSelectedSale(null)} />}
      {selectedProduct && <ProductDetailModal product={selectedProduct} onClose={() => setSelectedProduct(null)} />}
    </div>
  );
};

export default Reports;
