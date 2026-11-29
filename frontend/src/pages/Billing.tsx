import React, { useState, useRef, useEffect } from 'react';
import { ShoppingCart, AlertTriangle } from 'lucide-react';
import { Search, Plus, Minus, Trash2, CreditCard, Banknote, QrCode, Receipt, ShoppingCart, Package, AlertTriangle, Loader2, Camera, Settings, DollarSign, X } from 'lucide-react';
import CameraScanner from '../components/CameraScanner';
import { ProductSearch } from '../components/billing/ProductSearch';
import { CartList } from '../components/billing/CartList';
import { CheckoutSummary, InvoiceInfo } from '../components/billing/CheckoutSummary';
import { useBillingStore } from '../store/useBillingStore';
import { findProductBySku, searchProducts } from '../services/products';
import { generateInvoicePDF } from '../utils/invoiceGenerator';
import type { PaymentMethod, Product } from '../types';

const MIN_SEARCH_LENGTH = 2;
const SEARCH_DEBOUNCE_MS = 300;
import { useCashStore } from '../store/useCashStore';

const Billing = () => {
  const {
    cart,
    addToCart,
    removeFromCart,
    updateQuantity,
    getTotals,
    isProcessing,
    completeSale,
    taxRate
  } = useBillingStore();

  const { cashStatus, fetchCashStatus, updateCash } = useCashStore();
  const { user, profile } = useAuthStore();
  const isAdminOrSupervisor = profile?.role === 'admin' || profile?.role === 'supervisor';


  const [barcode, setBarcode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [invoiceInfo, setInvoiceInfo] = useState<InvoiceInfo | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [searchResults, setSearchResults] = useState<Product[]>([]);
  const [invoiceInfo, setInvoiceInfo] = useState<{ fileName: string } | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'card' | 'transfer'>('cash');
  const [invoiceType, setInvoiceType] = useState<'consumidor' | 'fiscal' | 'normal'>('normal');
  const [cashReceived, setCashReceived] = useState<string>('');
  const [showCashControl, setShowCashControl] = useState(false);
  const [cashForm, setCashForm] = useState({ opening_balance: '0', petty_cash: '0' });

  useEffect(() => {
    fetchCashStatus();
  }, []);

  useEffect(() => {
    if (cashStatus) {
      setCashForm({
        opening_balance: cashStatus.opening_balance?.toString() || '0',
        petty_cash: cashStatus.petty_cash?.toString() || '0'
      });
    }
  }, [cashStatus]);

  const handleUpdateCash = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await updateCash(parseFloat(cashForm.opening_balance), parseFloat(cashForm.petty_cash));
      setShowCashControl(false);
      fetchCashStatus();
    } catch (err: any) {
      console.error('Error al actualizar la caja:', err);
      setError(err.message || 'Error al actualizar la caja');
    }
  };
  const [customerName, setCustomerName] = useState('');
  const [customerRNC, setCustomerRNC] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [showResults, setShowResults] = useState(false);
  const [showCamera, setShowCamera] = useState(false);
  const barcodeInputRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    barcodeInputRef.current?.focus();
  }, []);

  // Búsqueda mientras se escribe, con debounce. Ignora respuestas que llegan tarde.
  useEffect(() => {
    if (barcode.length < MIN_SEARCH_LENGTH) {
      setSearchResults([]);
      setShowResults(false);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const results = await searchProducts(barcode);
        if (cancelled) return;
        setSearchResults(results);
        setShowResults(true);
      } catch (err) {
        console.error('Error searching products:', err);
      }
    }, SEARCH_DEBOUNCE_MS);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [barcode]);

  const resetSearch = () => {
    setBarcode('');
    setShowResults(false);
  };

  const handleSelectProduct = (product: Product) => {
    addToCart(product);
    resetSearch();
    barcodeInputRef.current?.focus();
  };

  const handleCameraScan = (code: string) => {
    setShowCamera(false);
    setBarcode(code);
    // Enviar el formulario después de que se actualice el estado
    setTimeout(() => {
      formRef.current?.requestSubmit();
    }, 50);
  };

  const handleBarcodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!barcode.trim()) return;

    // Si hay exactamente un resultado, se selecciona
    if (searchResults.length === 1) {
      handleSelectProduct(searchResults[0]);
      return;
    }

    setLoading(true);
    setError(null);
    setSuccess(false);

    try {
      const product = await findProductBySku(barcode);
      if (!product) {
        setError('Producto no encontrado.');
      } else {
        addToCart(product);
        resetSearch();
      }
    } catch (err) {
      console.error('Error finding product by SKU:', err);
      setError('Error al conectar con el servidor.');
    } finally {
      setLoading(false);
      barcodeInputRef.current?.focus();
    }
  };

  const handleCheckout = async () => {
    if (cart.length === 0) return;
    
    if (invoiceType === 'fiscal' && (!customerRNC.trim() || !customerName.trim())) {
      setError('Para Crédito Fiscal es obligatorio ingresar el RNC y el Nombre del Cliente.');
      return;
    }

    setError(null);

    // Guardar carrito y totales antes de que se vacíe el carrito
    const currentCart = [...cart];
    const totals = getTotals();

    const result = await completeSale(paymentMethod);

    if (result.success) {
      setSuccess(true);
    // Generate unique sequence (Mocking NCF sequence logic)
    const ncfSuffix = Math.floor(Math.random() * 1000000).toString().padStart(7, '0');
    let mockNcf = '';
    
    if (invoiceType === 'fiscal') mockNcf = `B0100${ncfSuffix}`;
    else if (invoiceType === 'consumidor') mockNcf = `B0200${ncfSuffix}`;
    else mockNcf = `T-${ncfSuffix}`; // Normal ticket

    const result = await completeSale(
      paymentMethod, 
      mockNcf, 
      invoiceType, 
      customerName || undefined, 
      customerRNC || undefined
    );
    
    if (result.success) {
      setSuccess(true);
      fetchCashStatus(); // Refresh cash summary immediately
      const amountRec = paymentMethod === 'cash' ? parseFloat(cashReceived) || total : total;
      const change = paymentMethod === 'cash' ? (parseFloat(cashReceived) || total) - total : 0;

      // Generate and download PDF organized by date folder
      const info = generateInvoicePDF(
        currentCart,
        { ...totals, taxRate },
        `INV-${Date.now().toString().slice(-6)}`,
        paymentMethod,
        invoiceType,
        mockNcf,
        amountRec,
        change,
        { name: customerName, rnc: customerRNC }
      );
      setInvoiceInfo(info);

      
      // Reset UI state for next sale
      setBarcode('');
      setCashReceived('');
      setPaymentMethod('cash');
      setInvoiceType('normal');
      setCustomerName('');
      setCustomerRNC('');
      setSearchResults([]);
      setShowResults(false);
      barcodeInputRef.current?.focus();
      
      setTimeout(() => { setSuccess(false); setInvoiceInfo(null); }, 6000);
    } else {
      setError(result.error);
    }
  };

  return (
    <>
      <div className="p-4 lg:p-8 flex flex-col lg:flex-row gap-8 lg:h-[calc(100vh-64px)] lg:overflow-hidden transition-colors duration-300">
        {/* Izquierda: escaneo y carrito */}
        <div className="flex-1 flex flex-col gap-6 lg:overflow-hidden">
          <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col gap-4 transition-colors duration-300">
            <h2 className="text-xl font-black text-slate-800 dark:text-white uppercase tracking-tight flex items-center gap-3">
              <ShoppingCart className="text-primary-600" size={24} />
              Nueva Venta
            </h2>
            <ProductSearch
              value={barcode}
              onChange={setBarcode}
              onSubmit={handleBarcodeSubmit}
              loading={loading}
              results={searchResults}
              showResults={showResults}
              onSelect={handleSelectProduct}
              onOpenCamera={() => setShowCamera(true)}
              inputRef={barcodeInputRef}
              formRef={formRef}
            />
          </div>

          {error && (
            <div role="alert" className="bg-red-50 border border-red-200 text-red-600 px-4 py-2 rounded-lg text-sm flex items-center gap-2">
              <AlertTriangle size={16} />
              {error}
            </div>
          )}

          <CartList items={cart} onChangeQuantity={updateQuantity} onRemove={removeFromCart} />
        </div>

        {/* Derecha: resumen de cobro */}
        <div className="w-full xl:w-96 flex flex-col gap-6">
          <CheckoutSummary
            totals={getTotals()}
            taxRate={taxRate}
            paymentMethod={paymentMethod}
            onPaymentMethodChange={setPaymentMethod}
            onConfirm={handleCheckout}
            canConfirm={cart.length > 0}
            isProcessing={isProcessing}
            success={success}
            invoiceInfo={invoiceInfo}
          />
        {error && (
          <div className="bg-red-50 border border-red-200 text-red-600 px-4 py-2 rounded-lg text-sm flex items-center gap-2">
            <AlertTriangle size={16} />
            {error}
          </div>
        )}

        {/* Cart List */}
        <div className="flex-1 bg-white dark:bg-slate-900 rounded-xl shadow-sm border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col min-h-[400px] xl:min-h-0">
          <div className="px-4 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 flex justify-between items-center text-slate-500 dark:text-slate-400 text-xs font-bold uppercase tracking-wider">
            <span>Contenido del Carrito</span>
            <span className="lg:mr-32">{cart.length} items</span>
          </div>

          <div className="flex-1 overflow-y-auto p-2 bg-white dark:bg-slate-900 rounded-b-xl">
            {cart.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-slate-400 gap-2 py-10">
                <ShoppingCart size={48} strokeWidth={1} />
                <p className="font-medium dark:text-slate-500">El carrito está vacío</p>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {cart.map((item) => (
                  <div key={item.id} className="flex flex-col sm:flex-row sm:items-center justify-between p-3 bg-white dark:bg-slate-800/50 border border-slate-100 dark:border-slate-700 rounded-lg gap-4 transition-colors">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-slate-50 dark:bg-slate-900 rounded flex items-center justify-center text-slate-400 shrink-0">
                        <Package size={20} />
                      </div>
                      <div className="min-w-0">
                        <p className="font-bold text-slate-800 dark:text-slate-200 truncate text-sm">{item.name}</p>
                        <p className="text-[10px] text-slate-400 font-mono italic">{item.barcode || 'N/A'}</p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-6">
                      <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-900 px-2 py-1 rounded-lg">
                        <button 
                          onClick={() => updateQuantity(item.id, (item.quantity || 0) - 1)}
                          className="p-1 hover:text-primary-600"
                        >
                          <Minus size={14} />
                        </button>
                        <span className="w-6 text-center font-bold text-slate-700 dark:text-slate-300 text-sm">{item.quantity}</span>
                        <button 
                          onClick={() => updateQuantity(item.id, (item.quantity || 0) + 1)}
                          className="p-1 hover:text-primary-600"
                        >
                          <Plus size={14} />
                        </button>
                      </div>
                      <div className="text-right min-w-[70px]">
                        <p className="font-bold text-slate-800 dark:text-slate-200 text-sm">${(item.price * (item.quantity || 0)).toFixed(2)}</p>
                        <p className="text-[10px] text-slate-400">${item.price.toFixed(2)} c/u</p>
                      </div>
                      <button 
                        onClick={() => removeFromCart(item.id)}
                        className="text-slate-300 hover:text-red-500 transition-colors"
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Right Column: Checkout Summary */}
      <div className="w-full xl:w-96 flex flex-col gap-6">
          <div className="bg-white dark:bg-slate-900 p-6 rounded-xl shadow-md border border-slate-200 dark:border-slate-800 flex flex-col gap-6 sticky top-24 max-h-[calc(100vh-120px)] overflow-y-auto custom-scrollbar">
            {/* Minimal Cash Balance Widget */}
            {cashStatus && isAdminOrSupervisor && (
              <div className="bg-slate-50 dark:bg-slate-800 px-5 py-3 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></div>
                  <span className="text-xs font-black uppercase tracking-widest text-slate-500 dark:text-slate-400">Balance en Caja</span>
                </div>
                <span className="text-xl font-black text-slate-900 dark:text-white tracking-tighter">
                  ${cashStatus.expected_cash_total.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                </span>
              </div>
            )}

            <h3 className="text-lg font-bold text-slate-800 dark:text-white flex items-center gap-2 border-b dark:border-slate-800 pb-4">
              <Receipt className="text-primary-600" size={20} />
              Finalizar Venta
            </h3>
          
          <div className="space-y-3">
            <div className="flex justify-between text-sm text-slate-500 dark:text-slate-400">
              <span>Subtotal</span>
              <span className="font-medium dark:text-slate-200">${getSubtotal().toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-sm text-slate-500 dark:text-slate-400">
              <span>ITBIS (18%)</span>
              <span className="font-medium dark:text-slate-200">${getTax().toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-xl font-black text-slate-900 dark:text-white pt-2 border-t dark:border-slate-800">
              <span>TOTAL</span>
              <span className="text-primary-600 dark:text-primary-400 tracking-tighter">${getTotal().toFixed(2)}</span>
            </div>
          </div>

          <div className="space-y-3">
            <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">Tipo de Comprobante</p>
            <div className="grid grid-cols-3 gap-2">
              <button 
                onClick={() => setInvoiceType('normal')}
                className={`py-2 rounded-lg font-bold text-[10px] transition-all ${
                  invoiceType === 'normal' 
                    ? 'bg-slate-800 text-white dark:bg-primary-500 shadow-md' 
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                Ticket Normal
              </button>
              <button 
                onClick={() => setInvoiceType('consumidor')}
                className={`py-2 rounded-lg font-bold text-[10px] transition-all ${
                  invoiceType === 'consumidor' 
                    ? 'bg-slate-800 text-white dark:bg-primary-500 shadow-md' 
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                Consumidor Final
              </button>
              <button 
                onClick={() => setInvoiceType('fiscal')}
                className={`py-2 rounded-lg font-bold text-[10px] transition-all ${
                  invoiceType === 'fiscal' 
                    ? 'bg-slate-800 text-white dark:bg-primary-500 shadow-md' 
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                Crédito Fiscal
              </button>
              <button 
                onClick={() => setShowCashControl(true)}
                className={`py-2 rounded-lg font-bold text-[10px] transition-all flex items-center justify-center ${
                  invoiceType === 'fiscal' 
                    ? 'bg-slate-800 text-white dark:bg-primary-500 shadow-md' 
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                <Settings size={18} />
              </button>
              {(!cashStatus || !cashStatus.id) && (
                <div className="px-2 py-1 bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400 text-[8px] font-black uppercase tracking-tighter rounded-md animate-pulse">
                  Turno No Iniciado
                </div>
              )}
            </div>
          </div>

          {(invoiceType === 'fiscal' || invoiceType === 'consumidor') && (
            <div className="space-y-3 p-4 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-700 animate-in slide-in-from-right-2 duration-300">
              <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest flex items-center gap-2">
                Datos del Cliente
                {invoiceType === 'fiscal' && <span className="text-red-500">* Obligatorio</span>}
              </p>
              
              <div className="space-y-2">
                <input 
                  type="text"
                  placeholder="Nombre / Razón Social"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm outline-none focus:ring-2 focus:ring-primary-500 dark:text-white"
                />
                
                {invoiceType === 'fiscal' && (
                  <input 
                    type="text"
                    placeholder="RNC / Cédula"
                    value={customerRNC}
                    onChange={(e) => setCustomerRNC(e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm outline-none focus:ring-2 focus:ring-primary-500 dark:text-white"
                  />
                )}
              </div>
            </div>
          )}

          <div className="space-y-3">
            <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">Método de Pago</p>
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-2">
              <button 
                onClick={() => setPaymentMethod('cash')}
                className={`flex items-center justify-center gap-2 py-3 rounded-xl font-bold text-sm transition-all ${
                  paymentMethod === 'cash' 
                    ? 'bg-primary-600 text-white shadow-lg shadow-primary-200 dark:shadow-primary-900/30' 
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                <Banknote size={18} />
                Efectivo
              </button>
              <button 
                onClick={() => setPaymentMethod('card')}
                className={`flex items-center justify-center gap-2 py-3 rounded-xl font-bold text-sm transition-all ${
                  paymentMethod === 'card' 
                    ? 'bg-primary-600 text-white shadow-lg shadow-primary-200 dark:shadow-primary-900/30' 
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                <CreditCard size={18} />
                Tarjeta
              </button>
              <button 
                onClick={() => setPaymentMethod('transfer')}
                className={`flex items-center justify-center gap-2 py-3 rounded-xl font-bold text-sm transition-all col-span-2 lg:col-span-1 ${
                  paymentMethod === 'transfer' 
                    ? 'bg-primary-600 text-white shadow-lg shadow-primary-200 dark:shadow-primary-900/30' 
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                <QrCode size={18} />
                Transf.
              </button>
            </div>
          </div>

          {paymentMethod === 'cash' && (
            <div className="space-y-3 animate-in slide-in-from-top-2 duration-300">
              <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">Efectivo Recibido</p>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-bold">$</span>
                <input 
                  type="number"
                  placeholder="0.00"
                  value={cashReceived}
                  onChange={(e) => setCashReceived(e.target.value)}
                  className="w-full pl-8 pr-4 py-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-primary-500 font-bold text-slate-800 dark:text-white"
                />
              </div>
              {parseFloat(cashReceived) > getTotal() && (
                <div className="flex justify-between items-center px-4 py-2 bg-primary-50 dark:bg-primary-900/20 rounded-lg border border-primary-100 dark:border-primary-900/30">
                  <span className="text-xs font-bold text-primary-700 dark:text-primary-400 uppercase">Cambio:</span>
                  <span className="text-lg font-black text-primary-600 dark:text-primary-400">
                    ${(parseFloat(cashReceived) - getTotal()).toFixed(2)}
                  </span>
                </div>
              )}

              {/* Insufficient Cash Warning */}
              {parseFloat(cashReceived) > getTotal() && cashStatus && (parseFloat(cashReceived) - getTotal()) > (cashStatus.expected_cash_total || 0) && (
                <div className="p-3 bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/30 rounded-xl flex items-center gap-2 animate-pulse">
                  <AlertTriangle size={16} className="text-amber-600 shrink-0" />
                  <p className="text-[10px] font-bold text-amber-700 dark:text-amber-400 leading-tight">
                    ATENCIÓN: No hay suficiente efectivo en caja para devolver ${ (parseFloat(cashReceived) - getTotal()).toFixed(2) }. 
                    <button 
                      onClick={() => setShowCashControl(true)}
                      className="ml-1 text-primary-600 underline font-black"
                    >
                      Ingresar fondo ahora
                    </button>
                  </p>
                </div>
              )}
            </div>
          )}

          <button 
            disabled={cart.length === 0 || isProcessing}
            onClick={handleCheckout}
            className="w-full bg-slate-900 dark:bg-primary-600 text-white py-4 rounded-xl font-black text-sm uppercase tracking-widest hover:opacity-90 disabled:bg-slate-200 disabled:text-slate-400 transition-all shadow-xl shadow-slate-200 dark:shadow-none"
          >
            {isProcessing ? 'Procesando...' : 'Confirmar Todo'}
          </button>

          {success && (
            <div className="p-4 bg-green-50 dark:bg-green-950/20 border border-green-200 dark:border-green-900/30 rounded-xl flex items-center gap-3 animate-in fade-in slide-in-from-bottom-2">
              <div className="w-8 h-8 rounded-full bg-green-500 flex items-center justify-center text-white shrink-0">
                <Receipt size={16} />
              </div>
              <div className="min-w-0">
                <p className="text-green-800 dark:text-green-200 font-bold text-sm">¡Venta Exitosa!</p>
                <p className="text-green-600 dark:text-green-400 text-xs">La factura se ha generado correctamente.</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Escáner con cámara: solo se abre en móvil */}
      {showCamera && (
        <CameraScanner
          onScan={handleCameraScan}
          onClose={() => setShowCamera(false)}
        />
      )}
    </>
    {/* Cash Control Modal */}
    {showCashControl && (
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm animate-in fade-in duration-300">
        <div className="bg-white dark:bg-slate-900 w-full max-w-sm rounded-3xl p-8 flex flex-col gap-6 shadow-2xl relative animate-in zoom-in-95 duration-300 border border-slate-200 dark:border-slate-800">
          <button 
            onClick={() => setShowCashControl(false)} 
            className="absolute top-4 right-4 text-slate-400 hover:text-slate-600"
          >
            <X size={20} />
          </button>
          <div className="text-center space-y-2">
            <h2 className="text-xl font-black text-slate-800 dark:text-white uppercase tracking-tighter">Abrir Turno</h2>
            <p className="text-slate-500 text-xs font-medium">Configura los valores base para el día de hoy.</p>
          </div>
          <form onSubmit={handleUpdateCash} className="flex flex-col gap-4">
            {error && (
              <div className="p-3 bg-red-50 text-red-600 rounded-xl flex items-center gap-2 text-sm font-bold border border-red-100 dark:bg-red-950/20 dark:text-red-400 dark:border-red-900/30">
                <AlertTriangle size={16} className="shrink-0" />
                <span>{error}</span>
              </div>
            )}
            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Fondo de Caja (Apertura)</label>
              <div className="relative">
                <DollarSign className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                <input 
                  type="number" 
                  step="0.01"
                  required
                  value={cashForm.opening_balance}
                  onChange={(e) => setCashForm({...cashForm, opening_balance: e.target.value})}
                  className="w-full pl-12 pr-4 py-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-primary-500 font-bold"
                  placeholder="0.00"
                />
              </div>
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Caja Chica</label>
              <div className="relative">
                <Package className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                <input 
                  type="number" 
                  step="0.01"
                  required
                  value={cashForm.petty_cash}
                  onChange={(e) => setCashForm({...cashForm, petty_cash: e.target.value})}
                  className="w-full pl-12 pr-4 py-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-primary-500 font-bold"
                  placeholder="0.00"
                />
              </div>
            </div>
            <button 
              type="submit" 
              className="w-full bg-primary-600 text-white font-black py-4 rounded-2xl hover:bg-primary-700 transition-all flex items-center justify-center gap-2 uppercase text-[10px] tracking-widest shadow-xl shadow-primary-500/20 mt-2"
            >
              Guardar Configuración
            </button>
          </form>
        </div>
      </div>
    )}

    {/* Camera scanner modal — only opens on mobile */}
    {showCamera && (
      <CameraScanner
        onScan={handleCameraScan}
        onClose={() => setShowCamera(false)}
      />
    )}
  </>
  );
};

export default Billing;
