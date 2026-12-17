import React, { useState, useRef, useEffect } from 'react';
import { ShoppingCart, AlertTriangle } from 'lucide-react';
import CameraScanner from '../components/CameraScanner';
import { ProductSearch } from '../components/billing/ProductSearch';
import { CartList } from '../components/billing/CartList';
import { CheckoutSummary, InvoiceInfo } from '../components/billing/CheckoutSummary';
import { InvoiceOptions } from '../components/billing/InvoiceOptions';
import { CashReceivedInput } from '../components/billing/CashReceivedInput';
import { CashSettingsModal } from '../components/cash/CashSettingsModal';
import { useBillingStore } from '../store/useBillingStore';
import { useCashStore } from '../store/useCashStore';
import { useAuthStore } from '../store/useAuthStore';
import { toast } from '../store/useToastStore';
import { findProductBySku, searchProducts } from '../services/products';
import { generateInvoicePDF } from '../utils/invoiceGenerator';
import { calculatePayment, validateInvoiceCustomer } from '../utils/invoiceHelpers';
import { commonTaxRate } from '../utils/taxLabel';
import { getSettings, type StoreSettings } from '../services/settings';
import type { InvoiceType, PaymentMethod, Product } from '../types';

const MIN_SEARCH_LENGTH = 2;
const SEARCH_DEBOUNCE_MS = 300;

const Billing = () => {
  const { cart, addToCart, removeFromCart, updateQuantity, getTotals, isProcessing, completeSale, taxRate, setTaxRate } = useBillingStore();
  const [requireCashShift, setRequireCashShift] = useState(true);
  const [storeSettings, setStoreSettings] = useState<StoreSettings | null>(null);

  React.useEffect(() => {
    getSettings()
      .then((s) => {
        setStoreSettings(s);
        if (s.tax_rate !== undefined && s.tax_rate !== null) {
          setTaxRate(Number(s.tax_rate));
        }
        if (s.require_cash_shift_for_billing !== undefined) {
          setRequireCashShift(Boolean(s.require_cash_shift_for_billing));
        }
      })
      .catch(() => {});
  }, [setTaxRate]);
  const { cashStatus, fetchCashStatus, updateCash } = useCashStore();
  const { profile } = useAuthStore();
  const isAdminOrSupervisor = profile?.role === 'admin' || profile?.role === 'supervisor';

  const [barcode, setBarcode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [invoiceInfo, setInvoiceInfo] = useState<InvoiceInfo | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [invoiceType, setInvoiceType] = useState<InvoiceType>('normal');
  const [customerName, setCustomerName] = useState('');
  const [customerRnc, setCustomerRnc] = useState('');
  const [cashReceived, setCashReceived] = useState('');
  const [showCashControl, setShowCashControl] = useState(false);
  const [searchResults, setSearchResults] = useState<Product[]>([]);
  const [showResults, setShowResults] = useState(false);
  const [showCamera, setShowCamera] = useState(false);
  const barcodeInputRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    barcodeInputRef.current?.focus();
    fetchCashStatus();
  }, [fetchCashStatus]);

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

  const resetSaleForm = () => {
    resetSearch();
    setSearchResults([]);
    setCashReceived('');
    setPaymentMethod('cash');
    setInvoiceType('normal');
    setCustomerName('');
    setCustomerRnc('');
    barcodeInputRef.current?.focus();
  };

  React.useEffect(() => {
    if (success) {
      barcodeInputRef.current?.focus();
    }
  }, [success]);

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F2' && cart.length > 0 && !isProcessing) {
        e.preventDefault();
        handleCheckout();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const handleCheckout = async () => {
    if (cart.length === 0) return;

    if (requireCashShift && !shiftStarted) {
      setError('Debes iniciar el turno e indicar el monto inicial en caja antes de facturar.');
      setShowCashControl(true);
      return;
    }

    const customerError = validateInvoiceCustomer(invoiceType, { name: customerName, rnc: customerRnc });
    if (customerError) {
      setError(customerError);
      return;
    }
    setError(null);

    // Guardar el carrito antes de que se vacíe
    const currentCart = [...cart];
    const customer = { name: customerName.trim() || undefined, rnc: customerRnc.trim() || undefined };

    const result = await completeSale(paymentMethod, { invoiceType, customer });

    if (!result.success) {
      setError(result.error);
      return;
    }

    setSuccess(true);
    fetchCashStatus();
    // El ticket usa los montos que calculó y registró el servidor.
    const { totals } = result;
    const { received, change } = calculatePayment(totals.total, cashReceived, paymentMethod === 'cash');
    if (storeSettings?.auto_print_receipt !== false) {
      try {
        setInvoiceInfo(generateInvoicePDF({
          cart: currentCart,
          totals: { ...totals, taxRate },
          saleId: result.saleId,
          paymentMethod,
          invoiceType,
          ncf: result.ncf,
          received,
          change,
          customer,
        }));
      } catch (err) {
        // La venta ya quedó registrada: solo falló el PDF.
        console.error('Error generating invoice PDF:', err);
        toast.error('La venta se registró, pero no se pudo generar el PDF.');
      }
    }

    resetSaleForm();
    setTimeout(() => { setSuccess(false); setInvoiceInfo(null); }, 6000);
  };

  const totals = getTotals();
  const cartTaxRate = taxRate === 0 ? 0 : commonTaxRate(cart.map(i => i.tax_rate), taxRate);
  const shiftStarted = Boolean(cashStatus?.id);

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
            totals={totals}
            taxRate={cartTaxRate}
            paymentMethod={paymentMethod}
            onPaymentMethodChange={setPaymentMethod}
            onConfirm={handleCheckout}
            canConfirm={cart.length > 0}
            isProcessing={isProcessing}
            success={success}
            invoiceInfo={invoiceInfo}
            header={cashStatus && isAdminOrSupervisor && (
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
            beforePayment={
              storeSettings?.enable_ncf !== false ? (
                <InvoiceOptions
                  invoiceType={invoiceType}
                  onInvoiceTypeChange={setInvoiceType}
                  customerName={customerName}
                  customerRnc={customerRnc}
                  onCustomerNameChange={setCustomerName}
                  onCustomerRncChange={setCustomerRnc}
                  shiftStarted={shiftStarted}
                  onOpenCashControl={isAdminOrSupervisor ? () => setShowCashControl(true) : undefined}
                />
              ) : null
            }
            afterPayment={paymentMethod === 'cash' && (
              <CashReceivedInput
                value={cashReceived}
                onChange={setCashReceived}
                total={totals.total}
                availableCash={cashStatus?.expected_cash_total}
                onOpenCashControl={isAdminOrSupervisor ? () => setShowCashControl(true) : undefined}
              />
            )}
          />
        </div>
      </div>

      {showCashControl && (
        <CashSettingsModal
          initialOpening={cashStatus?.opening_balance ?? 0}
          initialPetty={cashStatus?.petty_cash ?? 0}
          onSave={updateCash}
          onClose={() => setShowCashControl(false)}
        />
      )}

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
