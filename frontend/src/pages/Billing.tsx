import React, { useState, useRef, useEffect } from 'react';
import { ShoppingCart, AlertTriangle } from 'lucide-react';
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

  const [barcode, setBarcode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [invoiceInfo, setInvoiceInfo] = useState<InvoiceInfo | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [searchResults, setSearchResults] = useState<Product[]>([]);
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

    setError(null);

    // Guardar carrito y totales antes de que se vacíe el carrito
    const currentCart = [...cart];
    const totals = getTotals();

    const result = await completeSale(paymentMethod);

    if (result.success) {
      setSuccess(true);
      const info = generateInvoicePDF(
        currentCart,
        { ...totals, taxRate },
        `INV-${Date.now().toString().slice(-6)}`,
        paymentMethod
      );
      setInvoiceInfo(info);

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
  );
};

export default Billing;
