import { supabase } from '../lib/supabase';
import type { Category } from '../types';

export const listCategories = async (): Promise<Category[]> => {
  const { data, error } = await supabase
    .from('categories')
    .select('*')
    .order('name', { ascending: true });
  if (error) throw error;
  return (data ?? []) as Category[];
};

export const createCategory = async (name: string): Promise<void> => {
  const clean = name.trim();
  if (!clean) throw new Error('El nombre de la categoría es obligatorio.');
  const { error } = await supabase.from('categories').insert([{ name: clean }]);
  if (error) throw error;
};

export const deleteCategory = async (id: string): Promise<void> => {
  const { error } = await supabase.from('categories').delete().eq('id', id);
  if (error) throw error;
};
