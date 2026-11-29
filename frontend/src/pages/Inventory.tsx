import React, { useState, useEffect, useCallback } from 'react';
import { Search, Plus, Loader2, Tag } from 'lucide-react';
import { ProductTable } from '../components/inventory/ProductTable';
import { ProductFormModal } from '../components/inventory/ProductFormModal';
import { ProductFormState, EMPTY_PRODUCT_FORM, toProductInput } from '../components/inventory/productForm';
import { CategoryModal } from '../components/inventory/CategoryModal';
import { createProduct, deleteProduct, listProducts, updateProduct, DEFAULT_MIN_STOCK } from '../services/products';
import { createCategory, deleteCategory, listCategories } from '../services/categories';
import { getErrorMessage } from '../lib/errors';
import { toast } from '../store/useToastStore';
import type { Category, Product } from '../types';

const Inventory = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterCategory, setFilterCategory] = useState('all');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);

  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [formData, setFormData] = useState<ProductFormState>(EMPTY_PRODUCT_FORM);
  const [newCatName, setNewCatName] = useState('');

  const [saving, setSaving] = useState(false);
  const [savingCat, setSavingCat] = useState(false);

  const fetchProducts = useCallback(async () => {
    try {
      setProducts(await listProducts());
    } catch (err) {
      console.error('Error products:', err);
      toast.error(getErrorMessage(err, 'No se pudieron cargar los productos'));
    }
  }, []);

  const fetchCategories = useCallback(async () => {
    try {
      const data = await listCategories();
      setCategories(data);
      if (data.length > 0) {
        setFormData(prev => (prev.category ? prev : { ...prev, category: data[0].name }));
      }
    } catch (err) {
      console.error('Error categories:', err);
      toast.error(getErrorMessage(err, 'No se pudieron cargar las categorías'));
  const fetchData = async () => {
    setLoading(true);
    try {
      const [pd, cd] = await Promise.all([
        supabase.from('products').select('*').order('name', { ascending: true }),
        supabase.from('categories').select('*').order('name', { ascending: true })
      ]);
      
      if (pd.data) setProducts(pd.data);
      if (cd.data) {
        setCategories(cd.data);
        // Do not overwrite category if it's already selected in the form
        if (cd.data.length > 0 && !formData.category) {
          setFormData(prev => ({ ...prev, category: cd.data![0].name }));
        }
      }
    } catch (err) {
      console.error('Error fetching inventory data:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      await Promise.all([fetchProducts(), fetchCategories()]);
      setLoading(false);
    };
    load();
  }, [fetchProducts, fetchCategories]);

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;

    setSavingCat(true);
    try {
      await createCategory(newCatName);
      setNewCatName('');
      await fetchCategories();
    } catch (err) {
      toast.error('Error: ' + getErrorMessage(err));
    } finally {
      setSavingCat(false);
      fetchData();
    }
  };

  const handleDeleteCategory = async ({ id, name }: Category) => {
    if (!window.confirm(`¿Eliminar categoría "${name}"? Los productos con esta categoría no se borrarán.`)) return;
    try {
      await deleteCategory(id);
      await fetchCategories();
    } catch (err) {
      toast.error('Error: ' + getErrorMessage(err));
  const handleDeleteCategory = async (id: string, name: string) => {
    if (window.confirm(`¿Eliminar categoría "${name}"? Los productos con esta categoría no se borrarán.`)) {
      const { error } = await supabase.from('categories').delete().eq('id', id);
      if (error) alert('Error: ' + error.message);
      else fetchData();
    }
  };

  const handleOpenModal = (product?: Product) => {
    if (product) {
      setEditingProductId(product.id);
      setFormData({
        name: product.name,
        sku: product.sku,
        category: product.category || (categories[0]?.name || ''),
        price: product.price.toString(),
        stock: product.stock.toString(),
        min_stock: (product.min_stock || DEFAULT_MIN_STOCK).toString()
      });
    } else {
      setEditingProductId(null);
      setFormData({ ...EMPTY_PRODUCT_FORM, category: categories[0]?.name || '' });
    }
    setIsModalOpen(true);
  };

  const handleDeleteProduct = async ({ id, name }: Product) => {
    if (!window.confirm(`¿Estás seguro de eliminar "${name}"?`)) return;
    try {
      await deleteProduct(id);
      await fetchProducts();
    } catch (err) {
      toast.error('Error: ' + getErrorMessage(err));
  const handleDeleteProduct = async (id: string, name: string) => {
    if (window.confirm(`¿Estás seguro de eliminar "${name}"?`)) {
      const { error } = await supabase.from('products').delete().eq('id', id);
      if (error) alert('Error: ' + error.message);
      else fetchData();
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const input = toProductInput(formData);

    try {
      if (editingProductId) {
        await updateProduct(editingProductId, input);
      } else {
        await createProduct(input);
      }
      setIsModalOpen(false);
      await fetchProducts();
    } catch (err) {
      toast.error('Error: ' + getErrorMessage(err));
      fetchData();
    } catch (err: any) {
      alert('Error: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  const term = searchTerm.toLowerCase();
  const filteredProducts = products.filter(p => {
    const matchesSearch = p.name?.toLowerCase().includes(term) || p.sku?.toLowerCase().includes(term);
    const matchesCategory = filterCategory === 'all' || p.category === filterCategory;
    return matchesSearch && matchesCategory;
  });

  if (loading) {
    return (
      <div className="min-h-[400px] flex items-center justify-center p-8">
        <Loader2 className="animate-spin text-primary-600" size={48} />
      </div>
    );
  }

  return (
    <div className="p-4 lg:p-8 flex flex-col gap-6 transition-colors duration-300">
      <div className="flex flex-wrap justify-between items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Inventario</h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm">Gestiona productos y categorías</p>
        </div>
        <div className="flex gap-3">
          <button
            onClick={() => setIsCategoryModalOpen(true)}
            className="flex items-center gap-2 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 px-4 py-2 rounded-lg font-medium hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors border border-slate-200 dark:border-slate-700"
          >
            <Tag size={18} />
            <span className="hidden sm:inline">Categorías</span>
          </button>
          <button
            onClick={() => handleOpenModal()}
            className="flex items-center gap-2 bg-primary-600 text-white px-4 py-2 rounded-lg font-medium hover:bg-primary-700 transition-colors shadow-lg shadow-primary-100"
          >
            <Plus size={20} />
            <span>Nuevo</span>
          </button>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap gap-4 items-center">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-2.5 text-slate-400" size={18} />
            <input
              type="text"
              placeholder="Buscar..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10 pr-4 py-2 w-full border border-slate-200 dark:border-slate-700 rounded-lg text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
            />
          </div>
          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
          >
            <option value="all">Todas las categorías</option>
            {categories.map(cat => <option key={cat.id} value={cat.name}>{cat.name}</option>)}
          </select>
        </div>

        <ProductTable products={filteredProducts} onEdit={handleOpenModal} onDelete={handleDeleteProduct} />
      </div>

      {isCategoryModalOpen && (
        <CategoryModal
          categories={categories}
          newName={newCatName}
          saving={savingCat}
          onNewNameChange={setNewCatName}
          onAdd={handleAddCategory}
          onDelete={handleDeleteCategory}
          onClose={() => setIsCategoryModalOpen(false)}
        />
      )}

      {isModalOpen && (
        <ProductFormModal
          isEditing={editingProductId !== null}
          form={formData}
          categories={categories}
          saving={saving}
          onChange={setFormData}
          onSubmit={handleSubmit}
          onClose={() => setIsModalOpen(false)}
        />
      )}
    </div>
  );
};

export default Inventory;
