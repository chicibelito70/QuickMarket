import { Package } from 'lucide-react';
import { DetailModal } from './DetailModal';
import { StockStatus } from './ReportTable';
import type { Product } from '../../types';

/** Detalle de un producto del reporte de inventario. */
export const ProductDetailModal = ({ product, onClose }: { product: Product; onClose: () => void }) => (
  <DetailModal
    label={product.name}
    onClose={onClose}
    header={
      <div className="flex justify-between items-start mb-4">
        <div>
          <h2 className="text-xl font-black text-slate-900 dark:text-white uppercase flex items-center gap-2 max-w-[280px] break-words"><Package className="text-emerald-500 shrink-0" /> {product.name}</h2>
          <p className="text-xs font-bold text-slate-500 mt-1 font-mono uppercase tracking-widest">{product.sku}</p>
        </div>
        <div className="text-right shrink-0">
          <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">Valor Potencial en Stock</p>
          <p className="text-3xl font-black text-emerald-500">${(product.price * product.stock).toLocaleString('en-US', { minimumFractionDigits: 2 })}</p>
        </div>
      </div>
    }
  >
    <h3 className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-4 ml-1">Métricas de Inventario Actual</h3>
    <div className="grid grid-cols-2 gap-4">
      <div className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-100 dark:border-slate-800 flex flex-col items-center justify-center text-center">
        <span className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Precio de Venta</span>
        <span className="text-2xl font-black text-slate-900 dark:text-white">${product.price.toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
      </div>
      <div className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-100 dark:border-slate-800 flex flex-col items-center justify-center text-center">
        <span className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Stock Disponible</span>
        <span className={`text-2xl font-black ${product.stock <= product.min_stock ? 'text-red-500' : 'text-slate-900 dark:text-white'}`}>{product.stock} unds</span>
      </div>
    </div>

    <div className="mt-8 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
      <div>
        <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">Mínimo Sugerido de Reposición</p>
        <p className="font-bold text-slate-700 dark:text-slate-300">{product.min_stock} unds</p>
      </div>
      <StockStatus product={product} badge />
    </div>
  </DetailModal>
);
