import React, { useState, useRef, useEffect } from 'react';
import { Search, Plus, Minus, Trash2, CreditCard, Banknote, QrCode, Receipt, ShoppingCart, Package, AlertTriangle } from 'lucide-react';
import { useBillingStore, Product } from '../store/useBillingStore';
import { supabase } from '../lib/supabase';
import { generateInvoicePDF } from '../utils/invoiceGenerator';

const Billing = () => {
  const [barcode, setBarcode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const barcodeInputRef = useRef<HTMLInputElement>(null);
  
  const { 
    cart, 
    addToCart, 
    removeFromCart, 
    updateQuantity, 
    getSubtotal, 
    getTax, 
    getTotal,
    isProcessing,
    completeSale
  } = useBillingStore();

  // Keep input focused for barcode scanner
  useEffect(() => {
    barcodeInputRef.current?.focus();
  }, []);

  const handleBarcodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!barcode.trim()) return;

    setLoading(true);
    setError(null);

    try {
      // 1. Search in Supabase
      const { data, error: sbError } = await supabase
        .from('products')
        .select('*')
        .eq('barcode', barcode)
        .single();

      if (sbError) {
        // Mock data for demonstration if not found in DB
        console.warn('Product not found in DB, using mock data for demo');
        if (barcode === '123456') {
          addToCart({ id: '1', name: 'Leche Enterprise 1L', price: 1.50, barcode: '123456', stock: 50 });
        } else if (barcode === '789012') {
          addToCart({ id: '2', name: 'Pan de Molde', price: 2.10, barcode: '789012', stock: 20 });
        } else {
          setError('Producto no encontrado');
        }
      } else if (data) {
        addToCart(data as Product);
      }
    } catch (err) {
      setError('Error al buscar producto');
    } finally {
      setLoading(false);
      setBarcode('');
      barcodeInputRef.current?.focus();
    }
  };

  const handleCompleteSale = async (paymentMethod: string) => {
    if (cart.length === 0) return;
    
    const result = await completeSale(paymentMethod);
    
    if (result.success) {
      setSuccess('Venta completada con éxito');
      // Generate PDF
      generateInvoicePDF(
        cart, 
        { subtotal: getSubtotal(), tax: getTax(), total: getTotal() }, 
        result.saleId || 'N/A'
      );
      
      // Clear success message after 3 seconds
      setTimeout(() => setSuccess(null), 3000);
    } else {
      setError(result.error || 'Error al completar la venta');
    }
  };

  return (
    <div className="p-4 lg:p-8 flex flex-col lg:flex-row gap-6 h-[calc(100vh-64px)]">
      {/* Left Column: POS Controls & Cart */}
      <div className="flex-1 flex flex-col gap-6 overflow-hidden">
        {/* Barcode Input & Tools */}
        <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200 flex flex-col sm:flex-row gap-4">
          <form onSubmit={handleBarcodeSubmit} className="relative flex-1">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
              <QrCode size={20} />
            </div>
            <input
              ref={barcodeInputRef}
              type="text"
              value={barcode}
              onChange={(e) => setBarcode(e.target.value)}
              placeholder="Escanear código de barras..."
              className="block w-full pl-10 pr-3 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500 transition-all font-mono"
            />
            {loading && (
              <div className="absolute inset-y-0 right-10 flex items-center">
                <div className="animate-spin h-5 w-5 border-2 border-primary-500 border-t-transparent rounded-full"></div>
              </div>
            )}
          </form>
          <button className="bg-slate-100 text-slate-700 px-6 py-3 rounded-lg font-medium hover:bg-slate-200 transition-colors flex items-center gap-2">
            <Search size={20} />
            <span>Busqueda Manual</span>
          </button>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-600 px-4 py-2 rounded-lg text-sm flex items-center gap-2">
            <AlertTriangle size={16} />
            {error}
          </div>
        )}

        {success && (
          <div className="bg-green-50 border border-green-200 text-green-600 px-4 py-2 rounded-lg text-sm flex items-center gap-2">
            <Receipt size={16} />
            {success}
          </div>
        )}

        {/* Cart List */}
        <div className="flex-1 bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden flex flex-col">
          <div className="px-6 py-4 border-b border-slate-100 bg-slate-50 flex justify-between items-center text-slate-500 text-sm font-semibold uppercase tracking-wider">
            <span>Producto</span>
            <div className="grid grid-cols-3 gap-8 w-64 text-center">
              <span>Cant.</span>
              <span>Precio</span>
              <span>Total</span>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-2">
            {cart.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-slate-400 gap-2">
                <ShoppingCart size={48} strokeWidth={1.5} />
                <p>El carrito está vacío</p>
                <p className="text-xs">Escanee un producto para empezar</p>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {cart.map((item) => (
                  <div key={item.id} className="flex items-center justify-between p-4 bg-white border border-slate-100 rounded-lg hover:border-primary-200 transition-all">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 bg-slate-100 rounded flex items-center justify-center text-slate-400">
                        <Package size={24} />
                      </div>
                      <div>
                        <p className="font-semibold text-slate-800">{item.name}</p>
                        <p className="text-sm text-slate-500 font-mono">{item.barcode}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-8 w-64">
                      <div className="flex items-center gap-2">
                        <button 
                          onClick={() => updateQuantity(item.id, item.quantity - 1)}
                          className="p-1 hover:bg-slate-100 rounded text-slate-500"
                        >
                          <Minus size={16} />
                        </button>
                        <span className="w-8 text-center font-bold text-slate-700">{item.quantity}</span>
                        <button 
                          onClick={() => updateQuantity(item.id, item.quantity + 1)}
                          className="p-1 hover:bg-slate-100 rounded text-slate-500"
                        >
                          <Plus size={16} />
                        </button>
                      </div>
                      <span className="w-20 text-center text-slate-600">${item.price.toFixed(2)}</span>
                      <div className="flex items-center gap-4 w-24">
                        <span className="flex-1 text-right font-bold text-slate-800">${(item.price * item.quantity).toFixed(2)}</span>
                        <button 
                          onClick={() => removeFromCart(item.id)}
                          className="text-slate-400 hover:text-red-500 transition-colors"
                        >
                          <Trash2 size={18} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Right Column: Checkout Summary */}
      <div className="w-full lg:w-96 flex flex-col gap-6">
        <div className="bg-white p-6 rounded-xl shadow-md border border-slate-200 flex flex-col gap-6 sticky top-24">
          <h3 className="text-xl font-bold text-slate-800 flex items-center gap-2">
            <Receipt className="text-primary-600" />
            Resumen de Venta
          </h3>
          
          <div className="space-y-3">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal</span>
              <span>${getSubtotal().toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>IVA (15%)</span>
              <span>${getTax().toFixed(2)}</span>
            </div>
            <div className="h-px bg-slate-100 my-2"></div>
            <div className="flex justify-between text-2xl font-black text-slate-900">
              <span>TOTAL</span>
              <span className="text-primary-600">${getTotal().toFixed(2)}</span>
            </div>
          </div>

          <div className="space-y-3 mt-4">
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Método de Pago</p>
            <div className="grid grid-cols-2 gap-2">
              <button 
                onClick={() => handleCompleteSale('cash')}
                className="flex items-center justify-center gap-2 py-3 border-2 border-primary-600 bg-primary-50 text-primary-700 rounded-lg font-bold"
              >
                <Banknote size={20} />
                Efectivo
              </button>
              <button 
                onClick={() => handleCompleteSale('card')}
                className="flex items-center justify-center gap-2 py-3 border border-slate-200 text-slate-600 rounded-lg font-medium hover:bg-slate-50"
              >
                <CreditCard size={20} />
                Tarjeta
              </button>
            </div>
          </div>

          <button 
            disabled={cart.length === 0 || isProcessing}
            onClick={() => handleCompleteSale('cash')}
            className="w-full bg-primary-600 text-white py-4 rounded-xl font-bold text-lg shadow-lg shadow-primary-200 hover:bg-primary-700 disabled:bg-slate-300 disabled:shadow-none transition-all mt-4 flex items-center justify-center gap-3"
          >
            {isProcessing ? (
              <>
                <div className="animate-spin h-5 w-5 border-2 border-white border-t-transparent rounded-full"></div>
                PROCESANDO...
              </>
            ) : (
              'COMPLETAR VENTA'
            )}
          </button>

          {cart.length > 0 && (
            <div className="p-4 bg-yellow-50 border border-yellow-100 rounded-lg">
              <p className="text-xs text-yellow-700 flex items-center gap-2">
                <span className="w-2 h-2 bg-yellow-400 rounded-full animate-pulse"></span>
                Se generará factura automáticamente en PDF
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Billing;
