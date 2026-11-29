import React from 'react';
import { Plus, Loader2, Trash2 } from 'lucide-react';
import type { Category } from '../../types';

interface CategoryModalProps {
  categories: Category[];
  newName: string;
  saving: boolean;
  onNewNameChange: (name: string) => void;
  onAdd: (e: React.FormEvent) => void;
  onDelete: (category: Category) => void;
  onClose: () => void;
}

export const CategoryModal = ({
  categories, newName, saving, onNewNameChange, onAdd, onDelete, onClose,
}: CategoryModalProps) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
    <div role="dialog" aria-modal="true" aria-labelledby="category-modal-title" className="bg-white dark:bg-slate-900 w-full max-w-md rounded-2xl shadow-xl border dark:border-slate-800">
      <div className="p-6 border-b dark:border-slate-800 flex justify-between items-center">
        <h2 id="category-modal-title" className="text-xl font-bold dark:text-white">Gobernar Categorías</h2>
        <button type="button" aria-label="Cerrar" onClick={onClose}><Plus size={24} className="rotate-45 text-slate-400" /></button>
      </div>
      <div className="p-6 space-y-4">
        <form onSubmit={onAdd} className="flex gap-2">
          <input
            type="text"
            aria-label="Nueva categoría"
            value={newName}
            onChange={(e) => onNewNameChange(e.target.value)}
            placeholder="Nueva categoría..."
            className="flex-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-2 text-sm text-slate-900 dark:text-white"
          />
          <button
            type="submit"
            aria-label="Agregar categoría"
            disabled={saving}
            className="bg-primary-600 text-white p-2 rounded-lg hover:bg-primary-700"
          >
            {saving ? <Loader2 className="animate-spin" size={18} /> : <Plus size={18} />}
          </button>
        </form>
        <div className="max-h-60 overflow-y-auto space-y-2">
          {categories.map(cat => (
            <div key={cat.id} className="flex justify-between items-center p-2 bg-slate-50 dark:bg-slate-800/50 rounded-lg group">
              <span className="text-sm font-medium text-slate-700 dark:text-slate-300">{cat.name}</span>
              <button type="button" aria-label={`Eliminar categoría ${cat.name}`} onClick={() => onDelete(cat)} className="text-slate-300 hover:text-red-500"><Trash2 size={16} /></button>
            </div>
          ))}
        </div>
      </div>
    </div>
  </div>
);
