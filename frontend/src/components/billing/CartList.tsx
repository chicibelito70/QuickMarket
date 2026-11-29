import { Plus, Minus, Trash2, ShoppingCart, Package } from 'lucide-react';
import type { CartItem } from '../../store/useBillingStore';

interface CartListProps {
  items: CartItem[];
  onChangeQuantity: (productId: string, quantity: number) => void;
  onRemove: (productId: string) => void;
}

/** Lista de productos del carrito con controles de cantidad. */
export const CartList = ({ items, onChangeQuantity, onRemove }: CartListProps) => (
  <div className="flex-1 bg-white dark:bg-slate-900 rounded-xl shadow-sm border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col min-h-[400px] xl:min-h-0">
    <div className="px-4 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 flex justify-between items-center text-slate-500 dark:text-slate-400 text-xs font-bold uppercase tracking-wider">
      <span>Contenido del Carrito</span>
      <span className="lg:mr-32">{items.length} items</span>
    </div>

    <div className="flex-1 overflow-y-auto p-2 bg-white dark:bg-slate-900 rounded-b-xl">
      {items.length === 0 ? (
        <div className="h-full flex flex-col items-center justify-center text-slate-400 gap-2 py-10">
          <ShoppingCart size={48} strokeWidth={1} />
          <p className="font-medium dark:text-slate-500">El carrito está vacío</p>
        </div>
      ) : (
        <ul className="flex flex-col gap-2">
          {items.map((item) => (
            <li key={item.id} className="flex flex-col sm:flex-row sm:items-center justify-between p-3 bg-white dark:bg-slate-800/50 border border-slate-100 dark:border-slate-700 rounded-lg gap-4 transition-colors">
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
                    type="button"
                    aria-label={`Quitar una unidad de ${item.name}`}
                    onClick={() => onChangeQuantity(item.id, item.quantity - 1)}
                    className="p-1 hover:text-primary-600"
                  >
                    <Minus size={14} />
                  </button>
                  <span className="w-6 text-center font-bold text-slate-700 dark:text-slate-300 text-sm">{item.quantity}</span>
                  <button
                    type="button"
                    aria-label={`Agregar una unidad de ${item.name}`}
                    onClick={() => onChangeQuantity(item.id, item.quantity + 1)}
                    className="p-1 hover:text-primary-600"
                  >
                    <Plus size={14} />
                  </button>
                </div>
                <div className="text-right min-w-[70px]">
                  <p className="font-bold text-slate-800 dark:text-slate-200 text-sm">${(item.price * item.quantity).toFixed(2)}</p>
                  <p className="text-[10px] text-slate-400">${item.price.toFixed(2)} c/u</p>
                </div>
                <button
                  type="button"
                  aria-label={`Eliminar ${item.name}`}
                  onClick={() => onRemove(item.id)}
                  className="text-slate-300 hover:text-red-500 transition-colors"
                >
                  <Trash2 size={18} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  </div>
);
