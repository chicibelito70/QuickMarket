import { Request, Response } from 'express';
import { supabase } from '../lib/supabase';

// Crear una nueva compra de inventario
export const createPurchase = async (req: Request, res: Response) => {
  const { supplier_name, items, total_cost, receipt_url } = req.body;
  const user = req.user; // from auth middleware

  try {
    // 1. Crear el registro maestro de la compra
    const { data: purchaseData, error: purchaseError } = await supabase
      .from('purchases')
      .insert({
        user_id: user?.id,
        supplier_name,
        total_cost,
        receipt_url
      })
      .select()
      .single();

    if (purchaseError) throw purchaseError;

    // 2. Crear los renglones (items) y actualizar stock
    const purchaseItems = items.map((item: any) => ({
      purchase_id: purchaseData.id,
      product_id: item.product_id,
      quantity: item.quantity,
      unit_cost: item.unit_cost,
      total_cost: item.quantity * item.unit_cost
    }));

    const { error: itemsError } = await supabase
      .from('purchase_items')
      .insert(purchaseItems);

    if (itemsError) throw itemsError;

    // 3. Actualizar el inventario (Aumentar stock)
    for (const item of items) {
      // Necesitamos el stock actual primero para sumarle
      const { data: productData, error: fetchError } = await supabase
        .from('products')
        .select('stock, price')
        .eq('id', item.product_id)
        .single();
        
      if (fetchError) throw fetchError;

      const newStock = (productData.stock || 0) + item.quantity;
      const newPrice = item.new_selling_price !== undefined ? item.new_selling_price : productData.price;

      const { error: updateError } = await supabase
        .from('products')
        .update({ stock: newStock, price: newPrice })
        .eq('id', item.product_id);

      if (updateError) throw updateError;
    }

    res.status(201).json({ message: 'Compra registrada con éxito y stock actualizado', data: purchaseData });
  } catch (error: any) {
    console.error('Error creating purchase:', error);
    res.status(500).json({ error: error.message });
  }
};

// Obtener el historial de compras
export const getPurchases = async (req: Request, res: Response) => {
  try {
    const { data, error } = await supabase
      .from('purchases')
      .select(`
        *,
        purchase_items(
          *,
          products(name, sku)
        )
      `)
      .order('created_at', { ascending: false });

    if (error) throw error;
    res.json(data);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

// Obtener historial de precios de compra de un producto especifico
export const getProductPriceHistory = async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    const { data, error } = await supabase
      .from('purchase_items')
      .select('unit_cost, created_at, purchases(supplier_name)')
      .eq('product_id', id)
      .order('created_at', { ascending: true }) // Ascendente para que la grafica vaya del pasado al presente
      .limit(20);

    if (error) throw error;
    
    // Formatear los datos para recharts
    const formattedData = data.map((item: any) => ({
      date: new Date(item.created_at).toLocaleDateString('es-DO', { month: 'short', day: 'numeric' }),
      price: Number(item.unit_cost),
      supplier: item.purchases?.supplier_name || 'Desconocido'
    }));

    res.json(formattedData);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};
