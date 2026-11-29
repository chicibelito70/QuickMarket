import { useState, useEffect, useCallback } from 'react';
import { Download, Table as TableIcon, FilePieChart, Loader2, TrendingUp, ShoppingBag, DollarSign, Package, AlertCircle } from 'lucide-react';
import React, { useState, useEffect } from 'react';
import { FileText, Download, Filter, Calendar, Table as TableIcon, FilePieChart, Loader2, TrendingUp, ShoppingBag, DollarSign, Package, AlertCircle, X, CreditCard, User, Hash } from 'lucide-react';
import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { listSales } from '../services/sales';
import { listProducts } from '../services/products';
import { getErrorMessage } from '../lib/errors';
import { toast } from '../store/useToastStore';
import type { Product, Sale } from '../types';

type ReportType = 'sales' | 'inventory';

const Reports = () => {
  const [reportType, setReportType] = useState<ReportType>('sales');
  const [loading, setLoading] = useState(true);
  const [sales, setSales] = useState<Sale[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [startDate, setStartDate] = useState(new Date(new Date().setDate(new Date().getDate() - 7)).toISOString().split('T')[0]);
  const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);
  const [selectedSale, setSelectedSale] = useState<any | null>(null);
  const [selectedInventoryProduct, setSelectedInventoryProduct] = useState<any | null>(null);

  const fetchReportData = useCallback(async () => {
    setLoading(true);
    try {
      if (reportType === 'sales') {
        setSales(await listSales({ from: startDate, to: endDate }));
        let query = supabase.from('sales').select('*, profiles(full_name), sale_items(*, products(name, sku))');
        if (startDate) query = query.gte('created_at', `${startDate}T00:00:00`);
        if (endDate) query = query.lte('created_at', `${endDate}T23:59:59`);
        const { data, error } = await query.order('created_at', { ascending: false });
        if (error) throw error;
        setSales(data || []);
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

  const getSummary = () => {
    const totalRevenue = sales.reduce((acc, s) => acc + (Number(s.total_amount) || 0), 0);
    const totalTransactions = sales.length;
    const avgTicket = totalTransactions > 0 ? totalRevenue / totalTransactions : 0;
    return { totalRevenue, totalTransactions, avgTicket };
  };

  const summary = getSummary();

  const getInventorySummary = () => {
    return products.reduce((acc, p) => acc + (p.price * p.stock), 0);
  };
  const inventoryTotalValue = getInventorySummary();

  const exportToExcel = () => {
    let exportData: any[] = [];
    if (reportType === 'sales') {
      exportData = sales.map(s => ({
        ID: s.id,
        FECHA: new Date(s.created_at).toLocaleString(),
        CLIENTE: s.customer_name || 'MOSTRADOR',
        CAJERO: s.profiles?.full_name || 'Desconocido',
        NCF: s.ncf || 'N/A',
        METODO_PAGO: s.payment_method,
        TOTAL: s.total_amount
      }));
      // Add summary row
      exportData.push({});
      exportData.push({
        METODO_PAGO: 'GRAN TOTAL REPORTE',
        TOTAL: summary.totalRevenue
      });
    } else {
      exportData = products.map(p => ({
        PRODUCTO: p.name,
        SKU: p.sku,
        STOCK: p.stock,
        PRECIO_VENTA: p.price,
        VALOR_TOTAL_ESPERADO: p.price * p.stock
      }));
      exportData.push({});
      exportData.push({
        PRECIO_VENTA: 'VALOR PUBLICO STOCK',
        VALOR_TOTAL_ESPERADO: inventoryTotalValue
      });
    }

    const ws = XLSX.utils.json_to_sheet(exportData);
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
      ? sales.map(s => [s.id.slice(0, 8), new Date(s.created_at).toLocaleString(), s.customer_name || 'MOSTRADOR', s.payment_method, `$${s.total_amount.toFixed(2)}`])
      : products.map(p => [p.name, p.sku, p.stock, `$${p.price.toFixed(2)}`]);

    autoTable(doc, {
    if (reportType === 'sales') {
      body.push(['', '', '', 'GRAN TOTAL REV.', `$${summary.totalRevenue.toFixed(2)}`]);
      head[0] = ['ID', 'Fecha', 'Cliente', 'Cobro', 'Total'];
    } else {
      body.push(['', '', 'VALOR TOTAL INV.', `$${inventoryTotalValue.toFixed(2)}`]);
    }

    (doc as any).autoTable({
      startY: 35,
      head: head,
      body: body,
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
                                <tr key={s.id} onClick={() => setSelectedSale(s)} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer group">
                                    <td className="px-6 py-4 font-mono text-[10px] font-bold text-slate-400 group-hover:text-primary-500">#INV-{s.id.slice(-6).toUpperCase()}</td>
                                    <td className="px-6 py-4 dark:text-slate-300 font-medium">{new Date(s.created_at).toLocaleString()}</td>
                                    <td className="px-6 py-4 font-bold dark:text-slate-200">{s.customer_name || 'MOSTRADOR'}</td>
                                    <td className="px-6 py-4 text-center">
                                        <span className="px-2 py-1 bg-slate-100 dark:bg-slate-800 text-slate-500 rounded text-[9px] font-bold uppercase">{s.payment_method}</span>
                                    </td>
                                    <td className="px-6 py-4 text-right font-black dark:text-white group-hover:text-primary-500">${Number(s.total_amount).toFixed(2)}</td>
                                </tr>
                            ))
                        ) : (
                            products.map(p => (
                                <tr key={p.id} onClick={() => setSelectedInventoryProduct(p)} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer group">
                                    <td className="px-6 py-4 font-bold dark:text-white group-hover:text-primary-500">{p.name}</td>
                                    <td className="px-6 py-4 font-mono text-xs text-slate-400 group-hover:text-primary-400">{p.sku}</td>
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

      {/* MODAL DETALLE DE VENTA */}
      {selectedSale && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm" onClick={() => setSelectedSale(null)}>
          <div className="bg-white dark:bg-slate-900 w-full max-w-2xl max-h-[85vh] flex flex-col rounded-3xl overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-800 relative" onClick={e => e.stopPropagation()}>
            <button onClick={() => setSelectedSale(null)} className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 dark:hover:text-white z-10 bg-slate-100 dark:bg-slate-800 rounded-full p-2"><X size={20} /></button>
            
            <div className="p-6 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/50">
              <div className="flex justify-between items-start mb-4">
                <div>
                  <h2 className="text-xl font-black text-slate-900 dark:text-white uppercase flex items-center gap-2"><FileText className="text-primary-500" /> Factura #{selectedSale.id.slice(-6).toUpperCase()}</h2>
                  <p className="text-xs font-bold text-slate-500 mt-1">{new Date(selectedSale.created_at).toLocaleString('es-DO', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute:'2-digit' })}</p>
                </div>
                <div className="text-right">
                  <p className="text-3xl font-black text-slate-900 dark:text-white">${selectedSale.total_amount.toLocaleString('en-US', {minimumFractionDigits: 2})}</p>
                  <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mt-1 flex items-center justify-end gap-1"><CreditCard size={12} /> {selectedSale.payment_method}</p>
                </div>
              </div>
              
              <div className="grid grid-cols-2 gap-4 mt-6">
                <div className="p-3 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700">
                  <span className="text-[9px] font-black uppercase tracking-widest text-slate-400 flex items-center gap-1"><User size={12}/> Cliente</span>
                  <p className="font-bold text-slate-800 dark:text-slate-200 mt-1">{selectedSale.customer_name || 'Venta Mostrador'}</p>
                </div>
                <div className="p-3 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700">
                  <span className="text-[9px] font-black uppercase tracking-widest text-slate-400 flex items-center gap-1"><User size={12}/> Cajero</span>
                  <p className="font-bold text-slate-800 dark:text-slate-200 mt-1 capitalize">{selectedSale.profiles?.full_name || 'Sistema'}</p>
                </div>
                {(selectedSale.customer_rnc || selectedSale.ncf) && (
                  <>
                    <div className="p-3 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700">
                      <span className="text-[9px] font-black uppercase tracking-widest text-slate-400 flex items-center gap-1"><Hash size={12}/> RNC Cliente</span>
                      <p className="font-bold text-slate-800 dark:text-slate-200 mt-1">{selectedSale.customer_rnc || 'N/A'}</p>
                    </div>
                    <div className="p-3 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700">
                      <span className="text-[9px] font-black uppercase tracking-widest text-slate-400 flex items-center gap-1"><Hash size={12}/> NCF Generado</span>
                      <p className="font-bold text-primary-600 mt-1 font-mono">{selectedSale.ncf}</p>
                    </div>
                  </>
                )}
              </div>
            </div>
            
            <div className="flex-1 overflow-y-auto p-6 bg-white dark:bg-slate-900">
              <h3 className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-4 ml-1">Productos Facturados</h3>
              <div className="flex flex-col gap-3">
                {selectedSale.sale_items?.map((item: any) => (
                  <div key={item.id} className="flex justify-between items-center p-4 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/30">
                    <div>
                      <p className="font-bold text-sm text-slate-800 dark:text-slate-200">{item.products?.name || 'Producto Eliminado'}</p>
                      <p className="text-[10px] text-slate-400 font-mono mt-0.5">{item.quantity} uni x ${item.unit_price.toFixed(2)}</p>
                    </div>
                    <div className="font-black text-slate-900 dark:text-white">
                      ${item.total_price.toFixed(2)}
                    </div>
                  </div>
                ))}
              </div>
              
              <div className="mt-8 border-t border-slate-200 dark:border-slate-800 pt-4 space-y-2">
                <div className="flex justify-between text-xs font-bold text-slate-500">
                  <span>Subtotal</span>
                  <span>${selectedSale.subtotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-xs font-bold text-slate-500">
                  <span>ITBIS (18%)</span>
                  <span>${selectedSale.tax_amount.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-lg font-black text-slate-900 dark:text-white pt-2 border-t border-slate-100 dark:border-slate-800">
                  <span>Total</span>
                  <span>${selectedSale.total_amount.toFixed(2)}</span>
                </div>
              </div>
            </div>
            
          </div>
        </div>
      )}

      {/* MODAL DETALLE DE INVENTARIO */}
      {selectedInventoryProduct && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm" onClick={() => setSelectedInventoryProduct(null)}>
          <div className="bg-white dark:bg-slate-900 w-full max-w-2xl max-h-[85vh] flex flex-col rounded-3xl overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-800 relative" onClick={e => e.stopPropagation()}>
            <button onClick={() => setSelectedInventoryProduct(null)} className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 dark:hover:text-white z-10 bg-slate-100 dark:bg-slate-800 rounded-full p-2"><X size={20} /></button>
            
            <div className="p-6 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/50">
              <div className="flex justify-between items-start mb-4">
                <div>
                  <h2 className="text-xl font-black text-slate-900 dark:text-white uppercase flex items-center gap-2 max-w-[280px] break-words"><Package className="text-emerald-500 shrink-0" /> {selectedInventoryProduct.name}</h2>
                  <p className="text-xs font-bold text-slate-500 mt-1 font-mono uppercase tracking-widest">{selectedInventoryProduct.sku}</p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">Valor Potencial en Stock</p>
                  <p className="text-3xl font-black text-slate-900 dark:text-white text-emerald-500">${(selectedInventoryProduct.price * selectedInventoryProduct.stock).toLocaleString('en-US', {minimumFractionDigits: 2})}</p>
                </div>
              </div>
            </div>
            
            <div className="flex-1 overflow-y-auto p-6 bg-white dark:bg-slate-900">
              <h3 className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-4 ml-1">Métricas de Inventario Actual</h3>
              
              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-100 dark:border-slate-800 flex flex-col items-center justify-center text-center">
                  <span className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Precio de Venta</span>
                  <span className="text-2xl font-black text-slate-900 dark:text-white">${selectedInventoryProduct.price.toLocaleString('en-US', {minimumFractionDigits: 2})}</span>
                </div>
                
                <div className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-100 dark:border-slate-800 flex flex-col items-center justify-center text-center">
                  <span className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Stock Disponible</span>
                  <span className={`text-2xl font-black ${selectedInventoryProduct.stock <= selectedInventoryProduct.min_stock ? 'text-red-500' : 'text-slate-900 dark:text-white'}`}>{selectedInventoryProduct.stock} unds</span>
                </div>
              </div>

              <div className="mt-8 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">Mínimo Sugerido de Reposición</p>
                  <p className="font-bold text-slate-700 dark:text-slate-300">{selectedInventoryProduct.min_stock} unds</p>
                </div>
                
                <div className="text-right">
                  {selectedInventoryProduct.stock <= 0 ? (
                      <span className="inline-flex items-center gap-1 bg-red-100 dark:bg-red-900/30 text-red-600 px-3 py-1.5 rounded-lg font-black text-[10px] uppercase tracking-widest"><AlertCircle size={14} /> Agotado</span>
                  ) : selectedInventoryProduct.stock <= selectedInventoryProduct.min_stock ? (
                      <span className="inline-flex items-center gap-1 bg-amber-100 dark:bg-amber-900/30 text-amber-600 px-3 py-1.5 rounded-lg font-black text-[10px] uppercase tracking-widest">Bajo Stock</span>
                  ) : (
                      <span className="inline-flex items-center gap-1 bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 px-3 py-1.5 rounded-lg font-black text-[10px] uppercase tracking-widest">Saludable</span>
                  )}
                </div>
              </div>
            </div>
            
          </div>
        </div>
      )}
    </div>
  );
};

export default Reports;
