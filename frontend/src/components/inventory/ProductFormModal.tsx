import React from 'react';
import { Plus, Loader2 } from 'lucide-react';
import type { Category } from '../../types';
import { TAX_RATE_OPTIONS, type ProductFormState } from './productForm';

interface ProductFormModalProps {
  isEditing: boolean;
  form: ProductFormState;
  categories: Category[];
  saving: boolean;
  onChange: (form: ProductFormState) => void;
  onSubmit: (e: React.FormEvent) => void;
  onClose: () => void;
}

const inputClass = 'w-full bg-slate-50 dark:bg-slate-800 border dark:border-slate-700 rounded-lg p-2.5 dark:text-white';
const labelClass = 'text-xs font-bold text-slate-500 uppercase tracking-widest';

export const ProductFormModal = ({
  isEditing, form, categories, saving, onChange, onSubmit, onClose,
}: ProductFormModalProps) => {
  const set = (field: keyof ProductFormState) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => onChange({ ...form, [field]: e.target.value });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
      <div role="dialog" aria-modal="true" aria-labelledby="product-modal-title" className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-2xl shadow-2xl border dark:border-slate-800">
        <div className="p-6 border-b dark:border-slate-800 flex justify-between items-center">
          <h2 id="product-modal-title" className="text-xl font-bold dark:text-white">{isEditing ? 'Editar Producto' : 'Nuevo Producto'}</h2>
          <button type="button" aria-label="Cerrar" onClick={onClose}><Plus size={24} className="rotate-45 text-slate-400" /></button>
        </div>
        <form onSubmit={onSubmit} className="p-6 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2 space-y-1">
              <label htmlFor="product-name" className={labelClass}>Nombre</label>
              <input id="product-name" required value={form.name} onChange={set('name')} className={inputClass} />
            </div>
            <div className="space-y-1">
              <label htmlFor="product-sku" className={labelClass}>SKU</label>
              <input id="product-sku" required value={form.sku} onChange={set('sku')} className={inputClass} />
            </div>
            <div className="space-y-1">
              <label htmlFor="product-category" className={labelClass}>Categoría</label>
              <select id="product-category" value={form.category_id} onChange={set('category_id')} className={inputClass}>
                <option value="">Sin categoría</option>
                {categories.map(cat => <option key={cat.id} value={cat.id}>{cat.name}</option>)}
              </select>
            </div>
            <div className="space-y-1">
              <label htmlFor="product-price" className={labelClass}>Precio</label>
              <input id="product-price" required type="number" step="0.01" min="0" value={form.price} onChange={set('price')} className={inputClass} />
            </div>
            <div className="space-y-1">
              <label htmlFor="product-stock" className={labelClass}>Stock</label>
              <input id="product-stock" required type="number" min="0" value={form.stock} onChange={set('stock')} className={inputClass} />
            </div>
            <div className="space-y-1">
              <label htmlFor="product-tax" className={labelClass}>ITBIS</label>
              <select id="product-tax" value={form.tax_rate} onChange={set('tax_rate')} className={inputClass}>
                {TAX_RATE_OPTIONS.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
              </select>
            </div>
            <div className="space-y-1">
              <label htmlFor="product-min-stock" className={labelClass}>Stock mínimo</label>
              <input id="product-min-stock" required type="number" min="0" value={form.min_stock} onChange={set('min_stock')} className={inputClass} />
            </div>
          </div>
          <div className="flex gap-3 pt-6 border-t dark:border-slate-800">
            <button type="button" onClick={onClose} className="flex-1 py-2.5 border dark:border-slate-700 rounded-lg font-bold dark:text-white">Cancelar</button>
            <button type="submit" disabled={saving} className="flex-1 bg-primary-600 text-white py-2.5 rounded-lg font-bold shadow-lg shadow-primary-500/20">{saving ? <Loader2 className="animate-spin mx-auto" size={20} /> : isEditing ? 'Actualizar' : 'Crear'}</button>
          </div>
        </form>
      </div>
    </div>
  );
};
