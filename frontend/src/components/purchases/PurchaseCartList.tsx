import { Plus, Minus, Trash2, Package } from 'lucide-react';
import type { PurchaseCartItem } from '../../store/usePurchasesStore';

interface PurchaseCartListProps {
  items: PurchaseCartItem[];
  onQuantity: (id: string, quantity: number) => void;
  onUnitCost: (id: string, cost: number) => void;
  onSellingPrice: (id: string, price: number) => void;
  onRemove: (id: string) => void;
}

const priceBox = 'flex items-center bg-white dark:bg-slate-900 rounded-lg px-2 border';
const priceInput = 'w-20 text-center font-bold text-slate-800 dark:text-white bg-transparent outline-none py-2';

/** Productos que entran en la compra, con costo, precio de venta y cantidad editables. */
export const PurchaseCartList = ({ items, onQuantity, onUnitCost, onSellingPrice, onRemove }: PurchaseCartListProps) => (
  <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 flex-1 shadow-sm overflow-hidden flex flex-col">
    <h3 className="text-sm font-black uppercase tracking-widest text-slate-400 mb-4 flex items-center gap-2"><Package size={16} /> Entradas ({items.length})</h3>

    <ul className="flex flex-col gap-3 overflow-y-auto pr-2 custom-scrollbar">
      {items.length === 0 ? (
        <li className="h-48 flex items-center justify-center text-slate-400"><p>Busca un producto arriba para agregarlo a la compra.</p></li>
      ) : (
        items.map(item => (
          <li key={item.id} className="flex flex-col sm:flex-row p-4 gap-4 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-200 dark:border-slate-700">
            <div className="flex-1">
              <p className="font-bold text-slate-800 dark:text-slate-200">{item.name}</p>
              <p className="text-[10px] text-slate-400">SKU: {item.sku} · Stock: {item.stock}</p>
            </div>
            <div className="flex items-center gap-6">
              <div className="flex flex-col gap-1">
                <label htmlFor={`cost-${item.id}`} className="text-[9px] font-bold uppercase tracking-widest text-slate-400 text-center">Costo C/U</label>
                <div className={`${priceBox} border-slate-200 dark:border-slate-600`}>
                  <span className="text-slate-400 font-bold">$</span>
                  <input id={`cost-${item.id}`} type="number" step="0.01" min="0" value={item.unit_cost === 0 ? '' : item.unit_cost}
                    onChange={e => onUnitCost(item.id, parseFloat(e.target.value) || 0)} className={priceInput} placeholder="0.00" />
                </div>
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor={`price-${item.id}`} className="text-[9px] font-bold uppercase tracking-widest text-emerald-500 text-center">Precio Venta</label>
                <div className={`${priceBox} border-slate-200 dark:border-emerald-900/50`}>
                  <span className="text-emerald-500 font-bold">$</span>
                  <input id={`price-${item.id}`} type="number" step="0.01" min="0" value={item.new_selling_price === 0 ? '' : item.new_selling_price}
                    onChange={e => onSellingPrice(item.id, parseFloat(e.target.value) || 0)} className={priceInput} placeholder="0.00" />
                </div>
              </div>
              <div className="flex items-center gap-2 bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-600 p-1">
                <button type="button" aria-label={`Quitar una unidad de ${item.name}`} onClick={() => onQuantity(item.id, item.quantity - 1)} className="p-1 hover:text-orange-500 bg-slate-100 dark:bg-slate-800 rounded"><Minus size={14} /></button>
                <input type="number" min="1" aria-label={`Cantidad de ${item.name}`} value={item.quantity}
                  onChange={(e) => onQuantity(item.id, parseInt(e.target.value, 10))}
                  className="w-12 text-center font-bold text-slate-800 dark:text-white bg-transparent outline-none" />
                <button type="button" aria-label={`Agregar una unidad de ${item.name}`} onClick={() => onQuantity(item.id, item.quantity + 1)} className="p-1 hover:text-emerald-500 bg-slate-100 dark:bg-slate-800 rounded"><Plus size={14} /></button>
              </div>
              <div className="text-right w-20">
                <p className="text-xs uppercase tracking-widest text-slate-400 font-bold">Total</p>
                <p className="font-black text-slate-800 dark:text-white">${(item.quantity * item.unit_cost).toFixed(2)}</p>
              </div>
              <button type="button" aria-label={`Eliminar ${item.name}`} onClick={() => onRemove(item.id)} className="text-slate-300 hover:text-red-500"><Trash2 size={20} /></button>
            </div>
          </li>
        ))
      )}
    </ul>
  </div>
);
