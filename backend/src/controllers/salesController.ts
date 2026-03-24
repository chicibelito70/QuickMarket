import { Request, Response } from 'express';
import { supabase } from '../lib/supabase';

export const createSale = async (req: Request, res: Response) => {
  const { cart, subtotal, tax, total, paymentMethod, userId } = req.body;

  if (!cart || cart.length === 0) {
    return res.status(400).json({ message: 'Cart is empty' });
  }

  try {
    // 1. Create Sale Header
    const { data: saleData, error: saleError } = await supabase
      .from('sales')
      .insert({
        user_id: userId,
        subtotal,
        tax,
        total,
        payment_method: paymentMethod
      })
      .select()
      .single();

    if (saleError) throw saleError;

    // 2. Create Sale Items & Decrement Stock
    const saleItems = cart.map((item: any) => ({
      sale_id: saleData.id,
      product_id: item.id,
      quantity: item.quantity,
      unit_price: item.price,
      total_price: item.price * item.quantity
    }));

    const { error: itemsError } = await supabase.from('sale_items').insert(saleItems);
    if (itemsError) throw itemsError;

    // 3. Update Stocks (Serial approach for simplicity in demo, should be transactioned/batch in prod)
    for (const item of cart) {
      const { data: product } = await supabase
        .from('products')
        .select('stock')
        .eq('id', item.id)
        .single();
      
      if (product) {
        await supabase
          .from('products')
          .update({ stock: product.stock - item.quantity })
          .eq('id', item.id);
      }
    }

    res.status(201).json({ message: 'Sale completed successfully', saleId: saleData.id });
  } catch (error: any) {
    console.error('Sale error:', error);
    res.status(500).json({ message: 'Failed to complete sale', error: error.message });
  }
};
