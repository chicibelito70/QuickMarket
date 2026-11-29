import { useCallback, useEffect, useState } from 'react';
import { X, Image as ImageIcon, TrendingUp, Loader2, AlertTriangle } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { getPriceHistory } from '../../services/purchases';
import type { PricePoint, Purchase } from '../../types';

interface PurchaseDetailModalProps {
  purchase: Purchase;
  onClose: () => void;
}

/** Detalle de una compra con la gráfica del costo histórico del producto elegido. */
export const PurchaseDetailModal = ({ purchase, onClose }: PurchaseDetailModalProps) => {
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const [chartData, setChartData] = useState<PricePoint[]>([]);
  const [chartLoading, setChartLoading] = useState(false);

  const loadHistory = useCallback(async (productId: string) => {
    setSelectedProductId(productId);
    setChartLoading(true);
    try {
      setChartData(await getPriceHistory(productId));
    } catch (err) {
      console.error('Error loading price history:', err);
      setChartData([]);
    } finally {
      setChartLoading(false);
    }
  }, []);

  // Al abrir, se analiza el primer producto de la compra.
  useEffect(() => {
    const first = purchase.purchase_items[0];
    if (first) loadHistory(first.product_id);
  }, [purchase, loadHistory]);

  const selectedName = purchase.purchase_items.find(i => i.product_id === selectedProductId)?.products?.name ?? '';

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label="Detalle de factura"
        className="bg-white dark:bg-slate-900 w-full max-w-5xl h-[80vh] flex flex-col md:flex-row rounded-3xl overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-800 relative"
        onClick={e => e.stopPropagation()}>
        <button type="button" aria-label="Cerrar" onClick={onClose} className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 dark:hover:text-white z-10 bg-slate-100 dark:bg-slate-800 rounded-full p-2"><X size={20} /></button>

        {/* Lista de productos */}
        <div className="w-full md:w-1/3 border-r border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 flex flex-col">
          <div className="p-6 border-b border-slate-100 dark:border-slate-800">
            <h2 className="text-xl font-black text-slate-800 dark:text-white uppercase tracking-tighter">Detalle de Factura</h2>
            <p className="text-xs font-bold text-slate-500 uppercase tracking-widest mt-1">Proveedor: <span className="text-orange-600">{purchase.supplier_name}</span></p>
            <p className="text-3xl font-black text-slate-900 dark:text-white mt-4">${purchase.total_cost.toLocaleString('en-US', { minimumFractionDigits: 2 })}</p>
            {purchase.receipt_url && (
              <a href={purchase.receipt_url} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex items-center gap-2 text-[10px] font-black uppercase tracking-widest bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 px-3 py-1.5 rounded-lg hover:bg-blue-200 dark:hover:bg-blue-900/50 transition-colors w-fit">
                <ImageIcon size={14} /> Ver Comprobante Original
              </a>
            )}
          </div>

          <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-2 custom-scrollbar">
            <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2 ml-2">Ítems Comprados (Click para analizar)</p>
            {purchase.purchase_items.map(item => (
              <button key={item.id} type="button" aria-pressed={selectedProductId === item.product_id} onClick={() => loadHistory(item.product_id)}
                className={`flex flex-col text-left p-4 rounded-2xl border transition-all ${selectedProductId === item.product_id ? 'bg-orange-50 dark:bg-orange-900/20 border-orange-200 dark:border-orange-800' : 'bg-white dark:bg-slate-800 border-slate-100 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'}`}>
                <span className="font-bold text-slate-800 dark:text-slate-200">{item.products?.name}</span>
                <div className="flex justify-between w-full mt-2">
                  <span className="text-xs font-bold text-slate-400">{item.quantity} unds x ${item.unit_cost.toLocaleString()}</span>
                  <span className="text-sm font-black text-slate-900 dark:text-white">${item.total_cost.toLocaleString()}</span>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Gráfica de costos */}
        <div className="w-full md:w-2/3 p-6 flex flex-col bg-white dark:bg-slate-900">
          <h3 className="text-sm font-black uppercase tracking-widest text-slate-400 flex items-center gap-2 mb-6">
            <TrendingUp size={16} className="text-orange-500" /> Analítica de Costos: <span className="text-slate-800 dark:text-slate-200">{selectedName || 'Selecciona un ítem'}</span>
          </h3>

          <div className="flex-1 min-h-[300px]">
            {chartLoading ? (
              <div className="w-full h-full flex items-center justify-center"><Loader2 className="animate-spin text-orange-500" size={32} /></div>
            ) : chartData.length === 0 ? (
              <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 gap-2">
                <AlertTriangle size={32} />
                <p className="font-bold text-sm">Sin historial suficiente para analizar.</p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorPrice" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#f97316" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#f97316" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#334155" opacity={0.2} />
                  <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#94a3b8' }} dy={10} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#94a3b8' }} dx={-10} tickFormatter={(val: number) => `$${val}`} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#1e293b', border: 'none', borderRadius: '12px', color: '#fff', fontSize: '12px', fontWeight: 'bold' }}
                    itemStyle={{ color: '#f97316' }}
                    formatter={(value: number, _name: string, item: { payload?: PricePoint }) => [`$${value}`, `Costo (${item.payload?.supplier ?? ''})`]}
                    cursor={{ stroke: '#f97316', strokeWidth: 1, strokeDasharray: '4 4' }}
                  />
                  <Area type="monotone" dataKey="price" stroke="#f97316" strokeWidth={3} fillOpacity={1} fill="url(#colorPrice)" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
