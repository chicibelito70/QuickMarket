import { Request, Response } from 'express';
import { supabase } from '../lib/supabase';

export const createSale = async (req: Request, res: Response) => {
  const { items, subtotal, tax, total, payment_method, ncf, invoice_type, customer_name, customer_rnc } = req.body;
  const userId = req.user?.id;

  if (!items || items.length === 0) {
    return res.status(400).json({ message: 'Cart is empty' });
  }

  try {
    // 1. Pre-check stock for all items
    for (const item of items) {
      const { data: product, error: stockCheckError } = await supabase
        .from('products')
        .select('name, stock')
        .eq('id', item.product_id)
        .single();

      if (stockCheckError || !product) {
        return res.status(404).json({ message: `Producto no encontrado: ${item.product_id}` });
      }

      if (product.stock < item.quantity) {
        return res.status(400).json({ 
          message: `Stock insuficiente para: ${product.name}. Disponible: ${product.stock}` 
        });
      }
    }

    // 2. Create Sale Header
    const { data: saleData, error: saleError } = await supabase
      .from('sales')
      .insert({
        user_id: userId,
        subtotal: subtotal || (total - tax),
        tax_amount: tax,
        total_amount: total,
        payment_method: payment_method || 'cash',
        ncf,
        invoice_type: invoice_type || 'normal',
        customer_name: customer_name || 'Venta Mostrador',
        customer_rnc
      })
      .select()
      .single();

    if (saleError) {
      console.error('Sale Header Error:', saleError);
      throw saleError;
    }

    // 3. Create Sale Items & Decrement Stock
    const saleItems = items.map((item: any) => ({
      sale_id: saleData.id,
      product_id: item.product_id,
      quantity: item.quantity,
      unit_price: item.price,
      total_price: item.price * item.quantity
    }));

    const { error: itemsError } = await supabase.from('sale_items').insert(saleItems);
    if (itemsError) {
      console.error('Sale Items Error:', itemsError);
      throw itemsError;
    }

    // 4. Update Stocks
    for (const item of items) {
      const { data: product } = await supabase
        .from('products')
        .select('stock')
        .eq('id', item.product_id)
        .single();
      
      if (product) {
        await supabase
          .from('products')
          .update({ stock: product.stock - item.quantity })
          .eq('id', item.product_id);
      }
    }

    res.status(201).json({ message: 'Sale completed successfully', saleId: saleData.id });

  } catch (error: any) {
    console.error('Sale error:', error);
    res.status(500).json({ message: 'Failed to complete sale', error: error.message || 'Internal server error' });
  }
};
