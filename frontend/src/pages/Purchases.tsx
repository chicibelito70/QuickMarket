import React, { useState, useRef, useEffect } from 'react';
import { Search, Plus, Minus, Trash2, Package, Truck, Receipt, Upload, Image as ImageIcon, Loader2, Link2, AlertTriangle, X, TrendingUp, TrendingDown } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { supabase } from '../lib/supabase';
import { usePurchasesStore, PurchaseProduct } from '../store/usePurchasesStore';

const Purchases = () => {
  const [view, setView] = useState<'new' | 'history'>('new');
  
  // New Purchase State
  const { cart, addToCart, removeFromCart, updateQuantity, updateUnitCost, updateSellingPrice, getTotal, isProcessing, completePurchase } = usePurchasesStore();
  const [barcode, setBarcode] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [showResults, setShowResults] = useState(false);
  const [supplierName, setSupplierName] = useState('');
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  
  // History State
  const [history, setHistory] = useState<any[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [historySearch, setHistorySearch] = useState('');

  // Modal & Chart State
  const [selectedPurchase, setSelectedPurchase] = useState<any | null>(null);
  const [chartData, setChartData] = useState<any[]>([]);
  const [chartLoading, setChartLoading] = useState(false);
  const [selectedProductName, setSelectedProductName] = useState('');

  // Search logic
  useEffect(() => {
    const searchProducts = async () => {
      if (barcode.length < 2) {
        setSearchResults([]);
        setShowResults(false);
        return;
      }
      const { data, error } = await supabase
        .from('products')
        .select('*')
        .or(`name.ilike.%${barcode}%,sku.ilike.%${barcode}%`)
        .limit(5);

      if (!error && data) {
        setSearchResults(data);
        setShowResults(true);
      }
    };
    const debounce = setTimeout(searchProducts, 300);
    return () => clearTimeout(debounce);
  }, [barcode]);

  // Fetch History
  useEffect(() => {
    if (view === 'history') {
      fetchHistory();
    }
  }, [view]);

  const fetchHistory = async () => {
    setLoadingHistory(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const apiUrl = import.meta.env.VITE_API_URL || `${window.location.protocol}//${window.location.hostname}:3000`;
      const res = await fetch(`${apiUrl}/api/purchases`, {
        headers: {
          'Authorization': `Bearer ${session?.access_token}`
        }
      });
      if (res.ok) {
        const data = await res.json();
        setHistory(data);
      }
    } finally {
      setLoadingHistory(false);
    }
  };

  const fetchProductHistory = async (productId: string, productName: string) => {
    setChartLoading(true);
    setSelectedProductName(productName);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const apiUrl = import.meta.env.VITE_API_URL || `${window.location.protocol}//${window.location.hostname}:3000`;
      const res = await fetch(`${apiUrl}/api/purchases/product/${productId}/history`, {
        headers: {
          'Authorization': `Bearer ${session?.access_token}`
        }
      });
      if (res.ok) {
        const data = await res.json();
        setChartData(data);
      } else {
        setChartData([]);
      }
    } catch {
      setChartData([]);
    } finally {
      setChartLoading(false);
    }
  };

  const handleSelectPurchase = (h: any) => {
    setSelectedPurchase(h);
    // Auto load history for first item
    if (h.purchase_items && h.purchase_items.length > 0) {
      const firstItem = h.purchase_items[0];
      fetchProductHistory(firstItem.product_id, firstItem.products?.name);
    } else {
      setChartData([]);
      setSelectedProductName('');
    }
  };

  const handleSelectProduct = (product: any) => {
    addToCart(product);
    setBarcode('');
    setShowResults(false);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setReceiptFile(file);
      setPreviewUrl(URL.createObjectURL(file));
    }
  };

  const handleSubmit = async () => {
    setError(null);
    if (cart.length === 0) return setError('Añade productos a la compra.');
    if (!supplierName) return setError('Ingresa el nombre del proveedor.');
    
    // Validar costos > 0
    const invalidItems = cart.filter(c => c.unit_cost <= 0);
    if (invalidItems.length > 0) return setError('Todos los productos deben tener un costo unitario asignado.');

    const res = await completePurchase(supplierName, receiptFile);
    if (res.success) {
      setSuccess(true);
      setSupplierName('');
      setReceiptFile(null);
      setPreviewUrl(null);
      setTimeout(() => setSuccess(false), 5000);
    } else {
      setError(res.error || 'Error al procesar la compra.');
    }
  };

  return (
    <div className="p-4 lg:p-8 flex flex-col gap-6">
      {/* Header */}
      <div className="flex justify-between items-center bg-white dark:bg-slate-900 px-6 py-4 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-orange-100 dark:bg-orange-900/30 flex items-center justify-center text-orange-600 dark:text-orange-400">
            <Truck size={24} />
          </div>
          <div>
            <h1 className="text-2xl font-black text-slate-800 dark:text-white uppercase tracking-tighter leading-none">Abastecimiento</h1>
            <p className="text-slate-500 dark:text-slate-400 text-xs font-medium">Gestión de compras e inventario entrante</p>
          </div>
        </div>
        <div className="flex bg-slate-100 dark:bg-slate-800 rounded-xl p-1">
          <button 
            onClick={() => setView('new')}
            className={`px-4 py-2 font-bold text-xs uppercase tracking-widest rounded-lg transition-all ${view === 'new' ? 'bg-white dark:bg-primary-600 text-slate-900 dark:text-white shadow-sm' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'}`}
          >Ingreso</button>
          <button 
            onClick={() => setView('history')}
            className={`px-4 py-2 font-bold text-xs uppercase tracking-widest rounded-lg transition-all ${view === 'history' ? 'bg-white dark:bg-primary-600 text-slate-900 dark:text-white shadow-sm' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'}`}
          >Historial</button>
        </div>
      </div>

      {view === 'new' && (
        <div className="flex flex-col xl:flex-row gap-6">
          {/* Left Column: Search & Cart */}
          <div className="flex-1 flex flex-col gap-6">
            <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <div className="relative">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
                <input 
                  type="text" 
                  placeholder="Buscar producto a ingresar..." 
                  value={barcode}
                  onChange={(e) => setBarcode(e.target.value)}
                  className="w-full pl-12 pr-4 py-4 border rounded-xl outline-none text-lg font-medium bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:ring-primary-500 transition-all"
                />
                {showResults && searchResults.length > 0 && (
                  <div className="absolute top-full left-0 right-0 mt-2 bg-white dark:bg-slate-800 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-700 z-50 overflow-hidden">
                    {searchResults.map((p) => (
                      <button key={p.id} onClick={() => handleSelectProduct(p)} className="w-full flex justify-between p-4 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors text-left border-b border-slate-50 dark:border-slate-700 last:border-0">
                        <div className="flex flex-col">
                          <span className="font-bold text-slate-800 dark:text-white">{p.name}</span>
                          <span className="text-[10px] text-slate-400 font-mono">Stock actual: {p.stock}</span>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 flex-1 shadow-sm overflow-hidden flex flex-col">
              <h3 className="text-sm font-black uppercase tracking-widest text-slate-400 mb-4 flex items-center gap-2"><Package size={16} /> Entradas ({cart.length})</h3>
              
              <div className="flex flex-col gap-3 overflow-y-auto pr-2 custom-scrollbar">
                {cart.length === 0 ? (
                  <div className="h-48 flex items-center justify-center text-slate-400"><p>Busa un producto arriba para agregarlo a la compra.</p></div>
                ) : (
                  cart.map(item => (
                    <div key={item.id} className="flex flex-col sm:flex-row p-4 gap-4 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-200 dark:border-slate-700">
                      <div className="flex-1">
                        <p className="font-bold text-slate-800 dark:text-slate-200">{item.name}</p>
                        <p className="text-[10px] text-slate-400">SKU: {item.sku} · Stock: {item.stock}</p>
                      </div>
                      <div className="flex items-center gap-6">
                        <div className="flex flex-col gap-1">
                          <label className="text-[9px] font-bold uppercase tracking-widest text-slate-400 text-center">Costo C/U</label>
                          <div className="flex items-center bg-white dark:bg-slate-900 rounded-lg px-2 border border-slate-200 dark:border-slate-600">
                            <span className="text-slate-400 font-bold">$</span>
                            <input 
                              type="number" step="0.01" value={item.unit_cost === 0 ? '' : item.unit_cost}
                              onChange={e => updateUnitCost(item.id, parseFloat(e.target.value) || 0)}
                              className="w-20 text-center font-bold text-slate-800 dark:text-white bg-transparent outline-none py-2" placeholder="0.00"
                            />
                          </div>
                        </div>
                        <div className="flex flex-col gap-1">
                          <label className="text-[9px] font-bold uppercase tracking-widest text-emerald-500 text-center">Precio Venta</label>
                          <div className="flex items-center bg-white dark:bg-slate-900 rounded-lg px-2 border border-slate-200 dark:border-emerald-900/50">
                            <span className="text-emerald-500 font-bold">$</span>
                            <input 
                              type="number" step="0.01" value={item.new_selling_price === 0 ? '' : item.new_selling_price}
                              onChange={e => updateSellingPrice(item.id, parseFloat(e.target.value) || 0)}
                              className="w-20 text-center font-bold text-slate-800 dark:text-white bg-transparent outline-none py-2" placeholder="0.00"
                            />
                          </div>
                        </div>
                        <div className="flex items-center gap-2 bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-600 p-1">
                          <button onClick={() => updateQuantity(item.id, item.quantity - 1)} className="p-1 hover:text-orange-500 bg-slate-100 dark:bg-slate-800 rounded"><Minus size={14} /></button>
                          <input 
                            type="number" min="1" value={item.quantity === 0 ? '' : item.quantity}
                            onChange={(e) => updateQuantity(item.id, parseInt(e.target.value) || 0)}
                            onBlur={() => { if (item.quantity < 1 || isNaN(item.quantity)) updateQuantity(item.id, 1); }}
                            className="w-12 text-center font-bold text-slate-800 dark:text-white bg-transparent outline-none"
                          />
                          <button onClick={() => updateQuantity(item.id, item.quantity + 1)} className="p-1 hover:text-emerald-500 bg-slate-100 dark:bg-slate-800 rounded"><Plus size={14} /></button>
                        </div>
                        <div className="text-right w-20">
                          <p className="text-xs uppercase tracking-widest text-slate-400 font-bold">Total</p>
                          <p className="font-black text-slate-800 dark:text-white">${(item.quantity * item.unit_cost).toFixed(2)}</p>
                        </div>
                        <button onClick={() => removeFromCart(item.id)} className="text-slate-300 hover:text-red-500"><Trash2 size={20} /></button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Right Column: Summary & Image */}
          <div className="w-full xl:w-96 flex flex-col gap-6">
            <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col gap-6 sticky top-24">
              <h3 className="text-lg font-black text-slate-800 dark:text-white flex items-center gap-2 border-b dark:border-slate-800 pb-4">
                <Receipt className="text-orange-500" size={20} /> Finalizar Compra
              </h3>

              <div className="flex flex-col gap-2">
                <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">Proveedor</label>
                <input 
                  type="text" placeholder="Nombre de la empresa o suplidor" value={supplierName} onChange={e => setSupplierName(e.target.value)}
                  className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl outline-none font-bold text-slate-800 dark:text-white focus:border-orange-500"
                />
              </div>

              <div className="flex flex-col gap-2">
                <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">Foto del Comprobante (Opcional)</label>
                <div className="relative overflow-hidden">
                  {previewUrl ? (
                    <div className="relative rounded-xl overflow-hidden border-2 border-slate-200 dark:border-slate-700 aspect-video group">
                      <img src={previewUrl} alt="Preview" className="w-full h-full object-cover" />
                      <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-all cursor-pointer">
                        <span className="text-white font-bold text-sm" onClick={() => { setReceiptFile(null); setPreviewUrl(null); }}>Cambiar Foto</span>
                      </div>
                    </div>
                  ) : (
                    <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/50 hover:border-orange-500 transition-all cursor-pointer">
                      <div className="flex flex-col items-center justify-center pt-5 pb-6 text-slate-400">
                        <Upload size={24} className="mb-2" />
                        <p className="text-xs font-bold uppercase tracking-widest">Subir Imagen</p>
                      </div>
                      <input type="file" className="hidden" accept="image/*" onChange={handleFileChange} />
                    </label>
                  )}
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex justify-between items-center">
                <span className="text-xs font-black uppercase tracking-widest text-slate-500">Costo Total</span>
                <span className="text-3xl font-black text-slate-900 dark:text-white">${getTotal().toFixed(2)}</span>
              </div>

              {error && (
                <div className="p-3 bg-red-50 text-red-600 rounded-xl flex items-center gap-2 text-sm font-bold border border-red-100"><AlertTriangle size={16} />{error}</div>
              )}
              {success && (
                <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl flex items-center gap-2 text-sm font-bold border border-emerald-100"><Truck size={16} />¡Compra guardada y stock sumado!</div>
              )}

              <button 
                onClick={handleSubmit} disabled={isProcessing || cart.length === 0}
                className="w-full py-4 rounded-xl bg-slate-900 dark:bg-orange-600 text-white font-black uppercase tracking-widest shadow-lg disabled:opacity-50 flex justify-center items-center gap-2 mt-4 transition-all"
              >
                {isProcessing ? <><Loader2 size={18} className="animate-spin" /> Procesando...</> : 'Procesar Compra'}
              </button>
            </div>
          </div>
        </div>
      )}

      {view === 'history' && (
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm min-h-[60vh] flex flex-col gap-6">
          <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
            <h2 className="text-xl font-black text-slate-800 dark:text-white uppercase tracking-tighter">Historial de Compras</h2>
            <div className="relative max-w-md w-full">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
              <input 
                type="text" 
                placeholder="Buscar proveedor, fecha, o producto..." 
                value={historySearch}
                onChange={e => setHistorySearch(e.target.value)}
                className="w-full pl-10 pr-4 py-3 border border-slate-200 dark:border-slate-700 rounded-xl outline-none text-sm font-bold bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:border-orange-500 transition-all"
              />
            </div>
          </div>
          {loadingHistory ? (
            <div className="flex items-center justify-center h-48"><Loader2 className="animate-spin text-orange-500" size={32} /></div>
          ) : history.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-48 text-slate-400 gap-3">
              <Truck size={48} strokeWidth={1} />
              <p className="font-bold">No hay compras registradas aún.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b-2 border-slate-100 dark:border-slate-800 text-[10px] uppercase font-black tracking-widest text-slate-400">
                    <th className="p-4 rounded-tl-xl bg-slate-50 dark:bg-slate-800/50">Fecha / Admin</th>
                    <th className="p-4 bg-slate-50 dark:bg-slate-800/50">Proveedor</th>
                    <th className="p-4 bg-slate-50 dark:bg-slate-800/50">Ítems</th>
                    <th className="p-4 bg-slate-50 dark:bg-slate-800/50">Total</th>
                    <th className="p-4 rounded-tr-xl bg-slate-50 dark:bg-slate-800/50 text-right">Comprobante</th>
                  </tr>
                </thead>
                <tbody>
                  {(() => {
                    const filtered = history.filter(h => {
                      const query = historySearch.toLowerCase();
                      const dateStr = new Date(h.created_at).toLocaleDateString('es-DO', { year: 'numeric', month: 'short', day: 'numeric'}).toLowerCase();
                      const pName = h.supplier_name?.toLowerCase() || '';
                      const hasProduct = h.purchase_items?.some((i: any) => i.products?.name.toLowerCase().includes(query) || i.products?.sku.includes(query));
                      return pName.includes(query) || dateStr.includes(query) || hasProduct;
                    });
                    
                    if (filtered.length === 0) {
                      return <tr><td colSpan={5} className="text-center p-8 text-slate-400 font-bold">No se encontraron resultados para tu búsqueda.</td></tr>;
                    }

                    return filtered.map((h: any) => (
                    <tr key={h.id} onClick={() => handleSelectPurchase(h)} className="border-b border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer group">
                      <td className="p-4">
                        <p className="text-xs font-bold text-slate-800 dark:text-slate-200 group-hover:text-primary-600 transition-colors">{new Date(h.created_at).toLocaleDateString('es-DO', { year: 'numeric', month: 'short', day: 'numeric'})}</p>
                        <p className="text-[10px] text-slate-400 uppercase tracking-widest">Sistema</p>
                      </td>
                      <td className="p-4 font-bold text-slate-700 dark:text-slate-300">{h.supplier_name}</td>
                      <td className="p-4">
                        <div className="flex flex-col gap-1 max-w-[200px]">
                          {h.purchase_items?.map((item: any) => (
                            <div key={item.id} className="flex justify-between items-center text-[10px] bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded">
                              <span className="font-bold text-slate-600 dark:text-slate-300 truncate mr-2">{item.products?.name}</span>
                              <span className="text-orange-600 dark:text-orange-400 font-black shrink-0">x{item.quantity}</span>
                            </div>
                          ))}
                        </div>
                      </td>
                      <td className="p-4 font-black text-lg text-slate-800 dark:text-white">${Number(h.total_cost).toLocaleString('en-US', {minimumFractionDigits: 2})}</td>
                      <td className="p-4 text-right">
                        {h.receipt_url ? (
                          <a href={h.receipt_url} onClick={e => e.stopPropagation()} target="_blank" rel="noopener noreferrer" className="inline-flex items-center justify-center p-2 bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 rounded-lg hover:bg-blue-100 dark:hover:bg-blue-900/50 transition-colors" title="Ver Comprobante">
                            <ImageIcon size={18} />
                          </a>
                        ) : (
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">N/A</span>
                        )}
                      </td>
                    </tr>
                  ))})()}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* DETAILED PURCHASE MODAL */}
      {selectedPurchase && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm" onClick={() => setSelectedPurchase(null)}>
          <div className="bg-white dark:bg-slate-900 w-full max-w-5xl h-[80vh] flex flex-col md:flex-row rounded-3xl overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-800 relative" onClick={e => e.stopPropagation()}>
            <button onClick={() => setSelectedPurchase(null)} className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 dark:hover:text-white z-10 bg-slate-100 dark:bg-slate-800 rounded-full p-2"><X size={20} /></button>
            
            {/* Left Panel: Items List */}
            <div className="w-full md:w-1/3 border-r border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 flex flex-col">
              <div className="p-6 border-b border-slate-100 dark:border-slate-800">
                <h2 className="text-xl font-black text-slate-800 dark:text-white uppercase tracking-tighter">Detalle de Factura</h2>
                <p className="text-xs font-bold text-slate-500 uppercase tracking-widest mt-1">Proveedor: <span className="text-orange-600">{selectedPurchase.supplier_name}</span></p>
                <p className="text-3xl font-black text-slate-900 dark:text-white mt-4">${Number(selectedPurchase.total_cost).toLocaleString('en-US', {minimumFractionDigits: 2})}</p>
                {selectedPurchase.receipt_url && (
                  <a href={selectedPurchase.receipt_url} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex items-center gap-2 text-[10px] font-black uppercase tracking-widest bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 px-3 py-1.5 rounded-lg hover:bg-blue-200 dark:hover:bg-blue-900/50 transition-colors w-fit">
                    <ImageIcon size={14} /> Ver Comprobante Original
                  </a>
                )}
              </div>
              
              <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-2 custom-scrollbar">
                <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2 ml-2">Ítems Comprados (Click para analizar)</p>
                {selectedPurchase.purchase_items?.map((item: any) => (
                  <button 
                    key={item.id} 
                    onClick={() => fetchProductHistory(item.product_id, item.products?.name)}
                    className={`flex flex-col text-left p-4 rounded-2xl border transition-all ${selectedProductName === item.products?.name ? 'bg-orange-50 dark:bg-orange-900/20 border-orange-200 dark:border-orange-800' : 'bg-white dark:bg-slate-800 border-slate-100 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'}`}
                  >
                    <span className="font-bold text-slate-800 dark:text-slate-200">{item.products?.name}</span>
                    <div className="flex justify-between w-full mt-2">
                      <span className="text-xs font-bold text-slate-400">{item.quantity} unds x ${item.unit_cost.toLocaleString()}</span>
                      <span className="text-sm font-black text-slate-900 dark:text-white">${item.total_cost.toLocaleString()}</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Right Panel: Recharts Analysis */}
            <div className="w-full md:w-2/3 p-6 flex flex-col bg-white dark:bg-slate-900">
              <h3 className="text-sm font-black uppercase tracking-widest text-slate-400 flex items-center gap-2 mb-6">
                <TrendingUp size={16} className="text-orange-500" /> Analítica de Costos: <span className="text-slate-800 dark:text-slate-200">{selectedProductName || 'Selecciona un ítem'}</span>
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
                          <stop offset="5%" stopColor="#f97316" stopOpacity={0.3}/>
                          <stop offset="95%" stopColor="#f97316" stopOpacity={0}/>
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#334155" opacity={0.2} />
                      <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#94a3b8' }} dy={10} />
                      <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#94a3b8' }} dx={-10} tickFormatter={(val) => `$${val}`} />
                      <Tooltip 
                        contentStyle={{ backgroundColor: '#1e293b', border: 'none', borderRadius: '12px', color: '#fff', fontSize: '12px', fontWeight: 'bold' }}
                        itemStyle={{ color: '#f97316' }}
                        formatter={(value: any, name: string, props: any) => [`$${value}`, `Costo (${props.payload.supplier})`]}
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
      )}
    </div>
  );
};

export default Purchases;
