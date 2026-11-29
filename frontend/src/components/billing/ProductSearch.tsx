import React from 'react';
import { Search, Loader2, Camera } from 'lucide-react';
import type { Product } from '../../types';

interface ProductSearchProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  loading: boolean;
  results: Product[];
  showResults: boolean;
  onSelect: (product: Product) => void;
  onOpenCamera: () => void;
  inputRef: React.RefObject<HTMLInputElement>;
  formRef: React.RefObject<HTMLFormElement>;
}

/** Campo de escaneo/búsqueda con lista de resultados y botón de cámara (móvil). */
export const ProductSearch = ({
  value, onChange, onSubmit, loading, results, showResults, onSelect, onOpenCamera, inputRef, formRef,
}: ProductSearchProps) => (
  <>
    <form ref={formRef} onSubmit={onSubmit} className="relative group">
      <Search
        className={`absolute left-4 top-1/2 -translate-y-1/2 transition-all duration-300 ${
          value ? 'text-primary-500 scale-110' : 'text-slate-400'
        }`}
        size={20}
      />
      <input
        ref={inputRef}
        type="text"
        placeholder="Escanear código de barras o ingresar SKU..."
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`w-full pl-12 pr-4 py-4 border rounded-xl outline-none transition-all text-lg font-medium text-slate-900 dark:text-white placeholder:text-slate-400 ${
          value
            ? 'bg-white dark:bg-slate-800 border-primary-500 ring-4 ring-primary-50 dark:ring-primary-900/20 shadow-lg shadow-primary-50 dark:shadow-none'
            : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-primary-500 focus:bg-white dark:focus:bg-slate-800'
        }`}
      />
      {loading && <Loader2 className="absolute right-4 top-1/2 -translate-y-1/2 animate-spin text-primary-600" size={20} />}

      {showResults && results.length > 0 && (
        <div className="absolute top-full left-0 right-0 mt-2 bg-white dark:bg-slate-800 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-700 z-50 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200">
          <div className="p-2 border-b border-slate-50 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50">
            <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest px-2">Resultados encontrados</span>
          </div>
          <div className="max-h-60 overflow-y-auto">
            {results.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelect(p)}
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
    <div className="flex gap-2">
      <button className="flex-1 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 px-6 py-3 rounded-lg font-medium hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors flex items-center justify-center gap-2">
        <Search size={20} />
        <span className="whitespace-nowrap">Buscador</span>
      </button>
      {/* Botón de cámara: solo en pantallas móviles */}
      <button
        type="button"
        onClick={onOpenCamera}
        className="md:hidden flex items-center justify-center gap-2 bg-primary-600 hover:bg-primary-700 active:scale-95 text-white px-5 py-3 rounded-lg font-bold transition-all shadow-lg shadow-primary-200 dark:shadow-primary-900/30"
        title="Escanear con cámara"
      >
        <Camera size={20} />
        <span className="whitespace-nowrap text-sm">Cámara</span>
      </button>
    </div>
  </>
);
