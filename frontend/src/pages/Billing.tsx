import React, { useState, useRef, useEffect } from 'react';
import { Search, Plus, Minus, Trash2, CreditCard, Banknote, QrCode, Receipt, ShoppingCart, Package, AlertTriangle, Loader2 } from 'lucide-react';
import { useBillingStore, Product } from '../store/useBillingStore';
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

  const [barcode, setBarcode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'card' | 'transfer'>('cash');
  const barcodeInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    barcodeInputRef.current?.focus();
  }, []);

  const handleBarcodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!barcode.trim()) return;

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
        setError('Producto no encontrado en la base de datos.');
      } else {
        addToCart(data as Product);
        setBarcode('');
      }
    } catch (err) {
      console.error('Error scanning barcode:', err);
      setError('Error al conectar con el servidor.');
    } finally {
      setLoading(false);
      barcodeInputRef.current?.focus();
    }
  };

  const handleCheckout = async () => {
    if (cart.length === 0) return;
    
    setError(null);
    const result = await completeSale();
    
    if (result.success) {
      setSuccess(true);
      // Generate and download PDF
      generateInvoicePDF({
        items: cart,
        subtotal: getSubtotal(),
        tax: getTax(),
        total: getTotal(),
        paymentMethod,
        invoiceNumber: `INV-${Date.now().toString().slice(-6)}`
      });
      
      setTimeout(() => setSuccess(false), 5000);
    } else {
      setError(result.error || 'Error al procesar la venta');
    }
  };

  return (
    <div className="p-4 lg:p-8 flex flex-col lg:flex-row gap-8 h-[calc(100vh-64px)] overflow-hidden">
      {/* Left side: Cart and Scanning */}
      <div className="flex-1 flex flex-col gap-6 overflow-hidden">
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col gap-4">
          <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
            <ShoppingCart className="text-primary-600" size={24} />
            Nueva Venta
          </h2>
          <form onSubmit={handleBarcodeSubmit} className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
            <input 
              ref={barcodeInputRef}
              type="text" 
              placeholder="Escanear código de barras o ingresar SKU..." 
              value={barcode}
              onChange={(e) => setBarcode(e.target.value)}
              className="w-full pl-12 pr-4 py-4 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-primary-500 outline-none transition-all text-lg font-medium"
            />
            {loading && <Loader2 className="absolute right-4 top-1/2 -translate-y-1/2 animate-spin text-primary-600" size={20} />}
          </form>
          {error && (
            <div className="bg-red-50 text-red-600 p-3 rounded-lg text-sm font-medium flex items-center gap-2 border border-red-100">
              <AlertTriangle size={18} />
              {error}
            </div>
          )}
        </div>

        <div className="flex-1 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
          <div className="p-4 border-b border-slate-100 bg-slate-50 flex justify-between items-center">
            <span className="font-bold text-slate-700 uppercase text-xs tracking-wider">Productos en Carrito ({cart.length})</span>
            <button onClick={clearCart} className="text-red-600 text-xs font-bold hover:underline">Vaciar Todo</button>
          </div>
          
          <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-3">
            {cart.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center opacity-20 py-20">
                <Package size={80} />
                <p className="text-xl font-bold mt-4">Carrito Vacío</p>
                <p className="text-sm">Escanea un producto para comenzar</p>
              </div>
            ) : (
              cart.map(item => (
                <div key={item.id} className="flex items-center gap-4 p-4 bg-slate-50 rounded-xl border border-slate-100 group">
                  <div className="flex-1">
                    <h3 className="font-bold text-slate-900">{item.name}</h3>
                    <p className="text-xs text-slate-500 font-mono italic">SKU: {item.barcode}</p>
                  </div>
                  <div className="flex items-center gap-3 bg-white px-3 py-1.5 rounded-lg border border-slate-200">
                    <button 
                      onClick={() => updateQuantity(item.id, item.quantity - 1)}
                      className="text-slate-400 hover:text-primary-600"
                    >
                      <Minus size={16} />
                    </button>
                    <span className="font-bold text-slate-800 min-w-[20px] text-center">{item.quantity}</span>
                    <button 
                      onClick={() => updateQuantity(item.id, item.quantity + 1)}
                      className="text-slate-400 hover:text-primary-600"
                    >
                      <Plus size={16} />
                    </button>
                  </div>
                  <div className="text-right min-w-[80px]">
                    <p className="font-bold text-slate-900">${(item.price * item.quantity).toFixed(2)}</p>
                    <p className="text-[10px] text-slate-400">${item.price.toFixed(2)} c/u</p>
                  </div>
                  <button 
                    onClick={() => removeFromCart(item.id)}
                    className="p-2 text-slate-300 hover:text-red-500 transition-colors"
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
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col gap-6">
          <h2 className="text-lg font-bold text-slate-800 border-b border-slate-100 pb-4 uppercase text-xs tracking-widest">Resumen de Pago</h2>
          
          <div className="space-y-3">
            <div className="flex justify-between text-slate-500 font-medium">
              <span>Subtotal</span>
              <span>${getSubtotal().toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-slate-500 font-medium">
              <span>Impuestos (15%)</span>
              <span>${getTax().toFixed(2)}</span>
            </div>
            <div className="flex justify-between items-center pt-3 border-t border-slate-100">
              <span className="text-slate-900 font-bold">Total a Pagar</span>
              <span className="text-3xl font-black text-primary-600 tracking-tighter">${getTotal().toFixed(2)}</span>
            </div>
          </div>

          <div className="space-y-3 pt-2">
            <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Método de Pago</p>
            <div className="grid grid-cols-3 gap-2">
              <button 
                onClick={() => setPaymentMethod('cash')}
                className={`flex flex-col items-center gap-2 p-3 rounded-xl border transition-all ${paymentMethod === 'cash' ? 'bg-primary-50 border-primary-500 text-primary-700' : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50'}`}
              >
                <Banknote size={20} />
                <span className="text-[10px] font-bold">EFECTIVO</span>
              </button>
              <button 
                onClick={() => setPaymentMethod('card')}
                className={`flex flex-col items-center gap-2 p-3 rounded-xl border transition-all ${paymentMethod === 'card' ? 'bg-primary-50 border-primary-500 text-primary-700' : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50'}`}
              >
                <CreditCard size={20} />
                <span className="text-[10px] font-bold">TARJETA</span>
              </button>
              <button 
                onClick={() => setPaymentMethod('transfer')}
                className={`flex flex-col items-center gap-2 p-3 rounded-xl border transition-all ${paymentMethod === 'transfer' ? 'bg-primary-50 border-primary-500 text-primary-700' : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50'}`}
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
            <div className="p-4 bg-green-50 border border-green-200 rounded-xl flex items-center gap-3 animate-bounce">
              <div className="w-8 h-8 rounded-full bg-green-500 flex items-center justify-center text-white">
                <Plus size={20} />
              </div>
              <div>
                <p className="text-green-800 font-bold text-sm">Venta Exitosa</p>
                <p className="text-green-600 text-xs">El ticket se descargó correctamente.</p>
              </div>
            </div>
          )}
        </div>
        
        <div className="bg-slate-900 p-6 rounded-2xl text-white flex flex-col gap-2">
          <p className="text-slate-400 text-[10px] font-bold uppercase tracking-widest">Cajero de Turno</p>
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-slate-700 flex items-center justify-center text-xs font-bold">JP</div>
            <p className="font-bold">Juan Pérez</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Billing;
