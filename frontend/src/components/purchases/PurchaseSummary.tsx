import React from 'react';
import { Receipt, Upload, Loader2, AlertTriangle, Truck } from 'lucide-react';

interface PurchaseSummaryProps {
  supplierName: string;
  onSupplierChange: (value: string) => void;
  previewUrl: string | null;
  onFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onClearFile: () => void;
  total: number;
  error: string | null;
  success: boolean;
  isProcessing: boolean;
  canSubmit: boolean;
  onSubmit: () => void;
}

/** Panel derecho de la compra: proveedor, foto del comprobante, total y confirmación. */
export const PurchaseSummary = ({
  supplierName, onSupplierChange, previewUrl, onFileChange, onClearFile, total, error, success, isProcessing, canSubmit, onSubmit,
}: PurchaseSummaryProps) => (
  <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col gap-6 sticky top-24">
    <h3 className="text-lg font-black text-slate-800 dark:text-white flex items-center gap-2 border-b dark:border-slate-800 pb-4">
      <Receipt className="text-orange-500" size={20} /> Finalizar Compra
    </h3>

    <div className="flex flex-col gap-2">
      <label htmlFor="supplier-name" className="text-[10px] font-black uppercase tracking-widest text-slate-400">Proveedor</label>
      <input id="supplier-name" type="text" placeholder="Nombre de la empresa o suplidor" value={supplierName}
        onChange={e => onSupplierChange(e.target.value)}
        className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl outline-none font-bold text-slate-800 dark:text-white focus:border-orange-500" />
    </div>

    <div className="flex flex-col gap-2">
      <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Foto del Comprobante (Opcional)</span>
      {previewUrl ? (
        <div className="relative rounded-xl overflow-hidden border-2 border-slate-200 dark:border-slate-700 aspect-video group">
          <img src={previewUrl} alt="Vista previa del comprobante" className="w-full h-full object-cover" />
          <button type="button" onClick={onClearFile}
            className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 focus:opacity-100 flex items-center justify-center transition-all text-white font-bold text-sm">
            Cambiar Foto
          </button>
        </div>
      ) : (
        <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/50 hover:border-orange-500 transition-all cursor-pointer">
          <div className="flex flex-col items-center justify-center pt-5 pb-6 text-slate-400">
            <Upload size={24} className="mb-2" />
            <p className="text-xs font-bold uppercase tracking-widest">Subir Imagen</p>
          </div>
          <input type="file" className="hidden" accept="image/*" onChange={onFileChange} />
        </label>
      )}
    </div>

    <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex justify-between items-center">
      <span className="text-xs font-black uppercase tracking-widest text-slate-500">Costo Total</span>
      <span className="text-3xl font-black text-slate-900 dark:text-white">${total.toFixed(2)}</span>
    </div>

    {error && (
      <div role="alert" className="p-3 bg-red-50 text-red-600 rounded-xl flex items-center gap-2 text-sm font-bold border border-red-100"><AlertTriangle size={16} />{error}</div>
    )}
    {success && (
      <div role="status" className="p-3 bg-emerald-50 text-emerald-600 rounded-xl flex items-center gap-2 text-sm font-bold border border-emerald-100"><Truck size={16} />¡Compra guardada y stock sumado!</div>
    )}

    <button type="button" onClick={onSubmit} disabled={isProcessing || !canSubmit}
      className="w-full py-4 rounded-xl bg-slate-900 dark:bg-orange-600 text-white font-black uppercase tracking-widest shadow-lg disabled:opacity-50 flex justify-center items-center gap-2 mt-4 transition-all">
      {isProcessing ? <><Loader2 size={18} className="animate-spin" /> Procesando...</> : 'Procesar Compra'}
    </button>
  </div>
);
