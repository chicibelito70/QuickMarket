import { MoreVertical, Trash2 } from 'lucide-react';
import { isLowStock } from '../../services/products';
import type { Product } from '../../types';

interface ProductTableProps {
  products: Product[];
  onEdit: (product: Product) => void;
  onDelete: (product: Product) => void;
}

export const ProductTable = ({ products, onEdit, onDelete }: ProductTableProps) => (
  <div className="overflow-x-auto">
    <table className="w-full text-left text-sm">
      <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-500">
        <tr>
          <th className="px-6 py-4">Producto</th>
          <th className="px-6 py-4">Categoría</th>
          <th className="px-6 py-4 text-center">Precio</th>
          <th className="px-6 py-4 text-center">Stock</th>
          <th className="px-6 py-4 text-right">Acciones</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
        {products.map(product => (
          <tr key={product.id} className="hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
            <td className="px-6 py-4 font-bold text-slate-900 dark:text-white">
              {product.name}
              <div className="text-[10px] text-slate-400 font-mono uppercase">{product.sku}</div>
            </td>
            <td className="px-6 py-4">
              <span className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider">
                {product.category || 'VARIOS'}
              </span>
            </td>
            <td className="px-6 py-4 font-bold text-center text-slate-900 dark:text-white">${product.price.toFixed(2)}</td>
            <td className="px-6 py-4 text-center">
              <span className={`font-bold ${isLowStock(product) ? 'text-red-600' : 'text-slate-700 dark:text-slate-300'}`}>
                {product.stock}
              </span>
            </td>
            <td className="px-6 py-4 text-right">
              <button type="button" aria-label={`Editar ${product.name}`} onClick={() => onEdit(product)} className="p-2 text-slate-400 hover:text-primary-600"><MoreVertical size={18} /></button>
              <button type="button" aria-label={`Eliminar ${product.name}`} onClick={() => onDelete(product)} className="p-2 text-slate-200 dark:text-slate-700 hover:text-red-500"><Trash2 size={18} /></button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);
