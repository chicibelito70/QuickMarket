import React, { useState, useRef, useEffect } from 'react';
import { Search, Plus, Minus, Trash2, CreditCard, Banknote, QrCode, Receipt, ShoppingCart, Package, AlertTriangle, Loader2 } from 'lucide-react';
import { useBillingStore, Product } from '../store/useBillingStore';
import { useAuthStore } from '../store/useAuthStore';
import { supabase } from '../lib/supabase';
import { generateInvoicePDF } from '../utils/invoiceGenerator';

const Billing = () => {
  const { 
    cart, 
    addToCart, 
    removeFromCart, 
    updateQuantity, 
    clearCart, 
    getSubtotal, 
    getTax, 
    getTotal,
    isProcessing,
    completeSale
  } = useBillingStore();
  const { user } = useAuthStore();

  const [barcode, setBarcode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'card' | 'transfer'>('cash');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [showResults, setShowResults] = useState(false);
  const barcodeInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    barcodeInputRef.current?.focus();
  }, []);

  // Search as you type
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

  const handleSelectProduct = (product: any) => {
    addToCart(product);
    setBarcode('');
    setShowResults(false);
    barcodeInputRef.current?.focus();
  };

  const handleBarcodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!barcode.trim()) return;
    
    // If there is exactly one result, select it
    if (searchResults.length === 1) {
      handleSelectProduct(searchResults[0]);
      return;
    }

    setLoading(true);
    setError(null);
    setSuccess(false);

    try {
      const { data, error: sbError } = await supabase
        .from('products')
        .select('*')
        .eq('sku', barcode)
        .single();

      if (sbError || !data) {
        setError('Producto no encontrado.');
      } else {
        addToCart(data as Product);
        setBarcode('');
        setShowResults(false);
      }
    } catch (err) {
      setError('Error al conectar con el servidor.');
    } finally {
      setLoading(false);
      barcodeInputRef.current?.focus();
    }
  };

  const handleCheckout = async () => {
    if (cart.length === 0) return;
    
    setError(null);
    
    // Capture totals before cart is potentially cleared on success
    const currentCart = [...cart];
    const subtotal = getSubtotal();
    const tax = getTax();
    const total = getTotal();

    const result = await completeSale(paymentMethod);
    
    if (result.success) {
      setSuccess(true);
      // Generate and download PDF
      generateInvoicePDF(
        currentCart, 
        { subtotal, tax, total }, 
        `INV-${Date.now().toString().slice(-6)}`,
        paymentMethod
      );
      
      setTimeout(() => setSuccess(false), 5000);
    } else {
      setError(result.error || 'Error al procesar la venta');
    }
  };

  return (
    <div className="p-4 lg:p-8 flex flex-col lg:flex-row gap-8 h-[calc(100vh-64px)] overflow-hidden transition-colors duration-300">
      {/* Left side: Cart and Scanning */}
      <div className="flex-1 flex flex-col gap-6 overflow-hidden">
        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col gap-4 transition-colors duration-300">
          <h2 className="text-xl font-bold text-slate-800 dark:text-white flex items-center gap-2">
            <ShoppingCart className="text-primary-600 dark:text-primary-400" size={24} />
            Nueva Venta
          </h2>
          <form onSubmit={handleBarcodeSubmit} className="relative group">
            <Search 
              className={`absolute left-4 top-1/2 -translate-y-1/2 transition-all duration-300 ${
                barcode ? 'text-primary-500 scale-110' : 'text-slate-400'
              }`} 
              size={20} 
            />
            <input 
              ref={barcodeInputRef}
              type="text" 
              placeholder="Escanear código de barras o ingresar SKU..." 
              value={barcode}
              onChange={(e) => setBarcode(e.target.value)}
              className={`w-full pl-12 pr-4 py-4 border rounded-xl outline-none transition-all text-lg font-medium text-slate-900 dark:text-white placeholder:text-slate-400 ${
                barcode 
                  ? 'bg-white dark:bg-slate-800 border-primary-500 ring-4 ring-primary-50 dark:ring-primary-900/20 shadow-lg shadow-primary-50 dark:shadow-none' 
                  : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-primary-500 focus:bg-white dark:focus:bg-slate-800'
              }`}
            />
            {loading && <Loader2 className="absolute right-4 top-1/2 -translate-y-1/2 animate-spin text-primary-600" size={20} />}
            
            {/* Search Results Dropdown */}
            {showResults && searchResults.length > 0 && (
              <div className="absolute top-full left-0 right-0 mt-2 bg-white dark:bg-slate-800 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-700 z-50 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200">
                <div className="p-2 border-b border-slate-50 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50">
                  <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest px-2">Resultados encontrados</span>
                </div>
                <div className="max-h-60 overflow-y-auto">
                  {searchResults.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handleSelectProduct(p)}
                      className="w-full flex items-center justify-between p-3 hover:bg-primary-50 dark:hover:bg-primary-900/20 transition-colors text-left border-b border-slate-50 dark:border-slate-700 last:border-0"
                    >
                      <div className="flex flex-col">
                        <span className="font-bold text-slate-800 dark:text-white">{p.name}</span>
                        <span className="text-[10px] text-slate-400 dark:text-slate-500 font-mono">SKU: {p.sku}</span>
                      </div>
                      <div className="text-right">
                        <span className="font-black text-primary-600 dark:text-primary-400">${p.price.toFixed(2)}</span>
                        <div className={`text-[10px] font-bold ${p.stock > 0 ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
                          {p.stock > 0 ? `${p.stock} disp.` : 'Agotado'}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </form>
          {error && (
            <div className="bg-red-50 text-red-600 p-3 rounded-lg text-sm font-medium flex items-center gap-2 border border-red-100">
              <AlertTriangle size={18} />
              {error}
            </div>
          )}
        </div>

        <div className="flex-1 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden flex flex-col transition-colors duration-300">
          <div className="p-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 flex justify-between items-center">
            <span className="font-bold text-slate-700 dark:text-slate-300 uppercase text-xs tracking-wider">Productos en Carrito ({cart.length})</span>
            <button onClick={clearCart} className="text-red-600 dark:text-red-400 text-xs font-bold hover:underline">Vaciar Todo</button>
          </div>
          
          <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-3">
            {cart.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center opacity-20 dark:opacity-10 py-20 text-slate-500 dark:text-slate-400">
                <Package size={80} />
                <p className="text-xl font-bold mt-4">Carrito Vacío</p>
                <p className="text-sm">Escanea un producto para comenzar</p>
              </div>
            ) : (
              cart.map(item => (
                <div key={item.id} className="flex items-center gap-4 p-4 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-100 dark:border-slate-700 group transition-colors">
                  <div className="flex-1">
                    <h3 className="font-bold text-slate-900 dark:text-white">{item.name}</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-mono italic">SKU: {item.barcode || 'N/A'}</p>
                  </div>
                  <div className="flex items-center gap-3 bg-white dark:bg-slate-900 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700">
                    <button 
                      onClick={() => updateQuantity(item.id, item.quantity - 1)}
                      className="text-slate-400 dark:text-slate-500 hover:text-primary-600 dark:hover:text-primary-400"
                    >
                      <Minus size={16} />
                    </button>
                    <span className="font-bold text-slate-800 dark:text-slate-200 min-w-[20px] text-center">{item.quantity}</span>
                    <button 
                      onClick={() => updateQuantity(item.id, item.quantity + 1)}
                      className="text-slate-400 dark:text-slate-500 hover:text-primary-600 dark:hover:text-primary-400"
                    >
                      <Plus size={16} />
                    </button>
                  </div>
                  <div className="text-right min-w-[80px]">
                    <p className="font-bold text-slate-900 dark:text-white">${(item.price * item.quantity).toFixed(2)}</p>
                    <p className="text-[10px] text-slate-400 dark:text-slate-500">${item.price.toFixed(2)} c/u</p>
                  </div>
                  <button 
                    onClick={() => removeFromCart(item.id)}
                    className="p-2 text-slate-300 dark:text-slate-600 hover:text-red-500 dark:hover:text-red-400 transition-colors"
                  >
                    <Trash2 size={20} />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Right side: Summary and Payment */}
      <div className="w-full lg:w-96 flex flex-col gap-6">
        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col gap-6 transition-colors duration-300">
          <h2 className="text-lg font-bold text-slate-800 dark:text-white border-b border-slate-100 dark:border-slate-800 pb-4 uppercase text-xs tracking-widest">Resumen de Pago</h2>
          
          <div className="space-y-3">
            <div className="flex justify-between text-slate-500 dark:text-slate-400 font-medium">
              <span>Subtotal</span>
              <span>${getSubtotal().toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-slate-500 dark:text-slate-400 font-medium">
              <span>Impuestos (15%)</span>
              <span>${getTax().toFixed(2)}</span>
            </div>
            <div className="flex justify-between items-center pt-3 border-t border-slate-100 dark:border-slate-800">
              <span className="text-slate-900 dark:text-white font-bold">Total a Pagar</span>
              <span className="text-3xl font-black text-primary-600 dark:text-primary-400 tracking-tighter">${getTotal().toFixed(2)}</span>
            </div>
          </div>

          <div className="space-y-3 pt-2">
            <p className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Método de Pago</p>
            <div className="grid grid-cols-3 gap-2">
              <button 
                onClick={() => setPaymentMethod('cash')}
                className={`flex flex-col items-center gap-2 p-3 rounded-xl border transition-all ${paymentMethod === 'cash' ? 'bg-primary-50 dark:bg-primary-900/20 border-primary-500 text-primary-700 dark:text-primary-400' : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50'}`}
              >
                <Banknote size={20} />
                <span className="text-[10px] font-bold">EFECTIVO</span>
              </button>
              <button 
                onClick={() => setPaymentMethod('card')}
                className={`flex flex-col items-center gap-2 p-3 rounded-xl border transition-all ${paymentMethod === 'card' ? 'bg-primary-50 dark:bg-primary-900/20 border-primary-500 text-primary-700 dark:text-primary-400' : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50'}`}
              >
                <CreditCard size={20} />
                <span className="text-[10px] font-bold">TARJETA</span>
              </button>
              <button 
                onClick={() => setPaymentMethod('transfer')}
                className={`flex flex-col items-center gap-2 p-3 rounded-xl border transition-all ${paymentMethod === 'transfer' ? 'bg-primary-50 dark:bg-primary-900/20 border-primary-500 text-primary-700 dark:text-primary-400' : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50'}`}
              >
                <QrCode size={20} />
                <span className="text-[10px] font-bold">TRANSF.</span>
              </button>
            </div>
          </div>

          <button 
            disabled={cart.length === 0 || isProcessing}
            onClick={handleCheckout}
            className="w-full bg-primary-600 text-white font-black py-4 rounded-xl hover:bg-primary-700 transition-all shadow-xl shadow-primary-100 flex items-center justify-center gap-3 disabled:opacity-50 disabled:shadow-none mt-2"
          >
            {isProcessing ? (
              <Loader2 className="animate-spin" size={24} />
            ) : (
              <>
                <Receipt size={24} />
                COBRAR E IMPRIMIR
              </>
            )}
          </button>

          {success && (
            <div className="p-4 bg-green-50 dark:bg-green-950/20 border border-green-200 dark:border-green-900/30 rounded-xl flex items-center gap-3 animate-bounce">
              <div className="w-8 h-8 rounded-full bg-green-500 flex items-center justify-center text-white">
                <Plus size={20} />
              </div>
              <div>
                <p className="text-green-800 dark:text-green-200 font-bold text-sm">Venta Exitosa</p>
                <p className="text-green-600 dark:text-green-400 text-xs">El ticket se descargó correctamente.</p>
              </div>
            </div>
          )}
        </div>
        
        <div className="bg-slate-900 dark:bg-slate-800 p-6 rounded-2xl text-white flex flex-col gap-2 shadow-xl">
          <p className="text-slate-400 text-[10px] font-bold uppercase tracking-widest">Cajero de Turno</p>
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-slate-700 dark:bg-slate-600 flex items-center justify-center text-xs font-bold">JP</div>
            <p className="font-bold">{user?.email?.split('@')[0] || 'Juan Pérez'}</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Billing;
