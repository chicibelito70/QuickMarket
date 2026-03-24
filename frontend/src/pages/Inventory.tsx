import React, { useState, useEffect } from 'react';
import { Search, Plus, Package, AlertTriangle, MoreVertical, Loader2, Filter } from 'lucide-react';
import { supabase } from '../lib/supabase';

interface Product {
  id: string;
  name: string;
  sku: string;
  category: string;
  price: number;
  stock: number;
  min_stock: number;
}

const Inventory = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterCategory, setFilterCategory] = useState('all');

  useEffect(() => {
    fetchProducts();
  }, []);

  const fetchProducts = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('products')
      .select('*')
      .order('name', { ascending: true });

    if (error) {
      console.error('Error fetching products:', error);
    } else {
      setProducts(data || []);
    }
    setLoading(false);
  };

  const filteredProducts = products.filter(p => {
    const matchesSearch = (p.name?.toLowerCase().includes(searchTerm.toLowerCase())) || 
                         (p.sku?.toLowerCase().includes(searchTerm.toLowerCase()));
    const matchesCategory = filterCategory === 'all' || p.category === filterCategory;
    return matchesSearch && matchesCategory;
  });

  if (loading) {
    return (
      <div className="min-h-[400px] flex items-center justify-center p-8">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="animate-spin text-primary-600" size={48} />
          <p className="text-slate-500 font-medium">Cargando inventario...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 lg:p-8 flex flex-col gap-6 transition-colors duration-300">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Inventario de Productos</h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm">Gestiona el stock y catálogo de tu minimarket</p>
        </div>
        <button className="flex items-center gap-2 bg-primary-600 text-white px-4 py-2 rounded-lg font-medium hover:bg-primary-700 transition-colors shadow-lg shadow-primary-100">
          <Plus size={20} />
          Nuevo Producto
        </button>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden transition-colors duration-300">
        <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap gap-4 items-center">
          <div className="relative flex-1 min-w-[200px] group">
            <Search 
              className={`absolute left-3 top-2.5 transition-colors ${
                searchTerm ? 'text-primary-600' : 'text-slate-400'
              }`} 
              size={18} 
            />
            <input 
              type="text" 
              placeholder="Buscar por nombre o código..." 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className={`pl-10 pr-4 py-2 w-full border rounded-lg text-sm outline-none transition-all focus:ring-2 text-slate-900 dark:text-white placeholder:text-slate-400 ${
                searchTerm 
                  ? 'bg-white dark:bg-slate-800 border-primary-500 ring-2 ring-primary-50 dark:ring-primary-900/20' 
                  : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 focus:ring-primary-500'
              }`}
            />
          </div>
          <div className="flex items-center gap-2">
            <Filter size={18} className="text-slate-400" />
            <select 
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-primary-500 outline-none text-slate-900 dark:text-white bg-white dark:bg-slate-800"
            >
              <option value="all">Todas las categorías</option>
              <option value="Abarrotes">Abarrotes</option>
              <option value="Lácteos">Lácteos</option>
              <option value="Limpieza">Limpieza</option>
              <option value="Panadería">Panadería</option>
            </select>
          </div>
        </div>
        
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-500 dark:text-slate-400 font-semibold uppercase text-xs">
              <tr>
                <th className="px-6 py-4">Producto</th>
                <th className="px-6 py-4">Categoría</th>
                <th className="px-6 py-4">Precio</th>
                <th className="px-6 py-4">Stock</th>
                <th className="px-6 py-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredProducts.length > 0 ? filteredProducts.map(product => (
                <tr key={product.id} className="hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
                  <td className="px-6 py-4">
                    <div className="font-bold text-slate-900 dark:text-white">{product.name}</div>
                    <div className="text-[10px] text-slate-400 dark:text-slate-500 font-mono uppercase tracking-wider">{product.sku}</div>
                  </td>
                  <td className="px-6 py-4">
                    <span className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 px-2 py-1 rounded text-[10px] font-bold uppercase">
                      {product.category || 'VARIOS'}
                    </span>
                  </td>
                  <td className="px-6 py-4 font-bold text-slate-900 dark:text-white">
                    ${(product.price || 0).toFixed(2)}
                  </td>
                  <td className="px-6 py-4">
                    <div className={`flex items-center gap-2 font-bold ${
                      (product.stock || 0) <= (product.min_stock || 10) ? 'text-red-600 dark:text-red-400' : 'text-slate-700 dark:text-slate-300'
                    }`}>
                      {(product.stock || 0) <= (product.min_stock || 10) && <AlertTriangle size={14} />}
                      {product.stock || 0}
                    </div>
                  </td>
                  <td className="px-6 py-4 text-right text-slate-400 dark:text-slate-600">
                    <button className="hover:text-slate-600 dark:hover:text-slate-300 transition-colors">
                      <MoreVertical size={20} />
                    </button>
                  </td>
                </tr>
              )) : (
                <tr>
                  <td colSpan={5} className="px-6 py-20 text-center">
                    <div className="flex flex-col items-center gap-3 opacity-20 dark:opacity-10 text-slate-500 dark:text-slate-400">
                      <Package size={64} />
                      <div className="text-lg font-bold">No hay productos</div>
                      <p className="text-sm">Empieza agregando tu primer producto al inventario</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default Inventory;
