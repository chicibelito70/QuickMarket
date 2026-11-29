import React, { useState, useEffect, useCallback } from 'react';
import { Search, Truck, Loader2 } from 'lucide-react';
import { usePurchasesStore } from '../store/usePurchasesStore';
import { listPurchases } from '../services/purchases';
import { searchProducts } from '../services/products';
import { getErrorMessage } from '../lib/errors';
import { toast } from '../store/useToastStore';
import { PurchaseCartList } from '../components/purchases/PurchaseCartList';
import { PurchaseSummary } from '../components/purchases/PurchaseSummary';
import { PurchaseHistoryTable } from '../components/purchases/PurchaseHistoryTable';
import { PurchaseDetailModal } from '../components/purchases/PurchaseDetailModal';
import { filterPurchases } from '../components/purchases/purchaseFilter';
import type { Product, Purchase } from '../types';

type View = 'new' | 'history';

const Purchases = () => {
  const [view, setView] = useState<View>('new');

  // Nueva compra
  const { cart, addToCart, removeFromCart, updateQuantity, updateUnitCost, updateSellingPrice, getTotal, isProcessing, completePurchase } = usePurchasesStore();
  const [search, setSearch] = useState('');
  const [searchResults, setSearchResults] = useState<Product[]>([]);
  const [supplierName, setSupplierName] = useState('');
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  // Historial
  const [history, setHistory] = useState<Purchase[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [historySearch, setHistorySearch] = useState('');
  const [selectedPurchase, setSelectedPurchase] = useState<Purchase | null>(null);

  // Búsqueda de productos con debounce; se ignoran respuestas tardías.
  useEffect(() => {
    if (search.length < 2) {
      setSearchResults([]);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const results = await searchProducts(search);
        if (!cancelled) setSearchResults(results);
      } catch (err) {
        console.error('Error searching products:', err);
      }
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [search]);

  const fetchHistory = useCallback(async () => {
    setLoadingHistory(true);
    try {
      setHistory(await listPurchases());
    } catch (err) {
      toast.error(getErrorMessage(err, 'No se pudo cargar el historial de compras'));
    } finally {
      setLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    if (view === 'history') fetchHistory();
  }, [view, fetchHistory]);

  // Libera la URL de la vista previa al cambiarla o al salir.
  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl); }, [previewUrl]);

  const handleSelectProduct = (product: Product) => {
    addToCart(product);
    setSearch('');
    setSearchResults([]);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setReceiptFile(file);
      setPreviewUrl(URL.createObjectURL(file));
    }
  };

  const clearFile = () => {
    setReceiptFile(null);
    setPreviewUrl(null);
  };

  const handleSubmit = async () => {
    setError(null);
    if (cart.length === 0) return setError('Añade productos a la compra.');
    if (!supplierName.trim()) return setError('Ingresa el nombre del proveedor.');
    if (cart.some(c => c.unit_cost <= 0)) return setError('Todos los productos deben tener un costo unitario asignado.');

    const res = await completePurchase(supplierName, receiptFile);
    if (res.success) {
      setSuccess(true);
      setSupplierName('');
      clearFile();
      setTimeout(() => setSuccess(false), 5000);
    } else {
      setError(res.error);
    }
  };

  const tabClass = (v: View) =>
    `px-4 py-2 font-bold text-xs uppercase tracking-widest rounded-lg transition-all ${view === v ? 'bg-white dark:bg-primary-600 text-slate-900 dark:text-white shadow-sm' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'}`;

  return (
    <div className="p-4 lg:p-8 flex flex-col gap-6">
      {/* Encabezado */}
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
        <div className="flex bg-slate-100 dark:bg-slate-800 rounded-xl p-1" role="tablist">
          <button type="button" role="tab" aria-selected={view === 'new'} onClick={() => setView('new')} className={tabClass('new')}>Ingreso</button>
          <button type="button" role="tab" aria-selected={view === 'history'} onClick={() => setView('history')} className={tabClass('history')}>Historial</button>
        </div>
      </div>

      {view === 'new' && (
        <div className="flex flex-col xl:flex-row gap-6">
          <div className="flex-1 flex flex-col gap-6">
            <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <div className="relative">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
                <input type="text" aria-label="Buscar producto" placeholder="Buscar producto a ingresar..." value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full pl-12 pr-4 py-4 border rounded-xl outline-none text-lg font-medium bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:ring-primary-500 transition-all" />
                {searchResults.length > 0 && (
                  <div className="absolute top-full left-0 right-0 mt-2 bg-white dark:bg-slate-800 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-700 z-50 overflow-hidden">
                    {searchResults.map((p) => (
                      <button key={p.id} type="button" onClick={() => handleSelectProduct(p)} className="w-full flex justify-between p-4 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors text-left border-b border-slate-50 dark:border-slate-700 last:border-0">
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

            <PurchaseCartList items={cart} onQuantity={updateQuantity} onUnitCost={updateUnitCost} onSellingPrice={updateSellingPrice} onRemove={removeFromCart} />
          </div>

          <div className="w-full xl:w-96 flex flex-col gap-6">
            <PurchaseSummary
              supplierName={supplierName}
              onSupplierChange={setSupplierName}
              previewUrl={previewUrl}
              onFileChange={handleFileChange}
              onClearFile={clearFile}
              total={getTotal()}
              error={error}
              success={success}
              isProcessing={isProcessing}
              canSubmit={cart.length > 0}
              onSubmit={handleSubmit}
            />
          </div>
        </div>
      )}

      {view === 'history' && (
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm min-h-[60vh] flex flex-col gap-6">
          <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
            <h2 className="text-xl font-black text-slate-800 dark:text-white uppercase tracking-tighter">Historial de Compras</h2>
            <div className="relative max-w-md w-full">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
              <input type="text" aria-label="Buscar en el historial" placeholder="Buscar proveedor, fecha, o producto..." value={historySearch}
                onChange={e => setHistorySearch(e.target.value)}
                className="w-full pl-10 pr-4 py-3 border border-slate-200 dark:border-slate-700 rounded-xl outline-none text-sm font-bold bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:border-orange-500 transition-all" />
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
            <PurchaseHistoryTable purchases={filterPurchases(history, historySearch)} onSelect={setSelectedPurchase} />
          )}
        </div>
      )}

      {selectedPurchase && <PurchaseDetailModal purchase={selectedPurchase} onClose={() => setSelectedPurchase(null)} />}
    </div>
  );
};

export default Purchases;
