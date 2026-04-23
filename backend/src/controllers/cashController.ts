import { Request, Response } from 'express';
import { supabase } from '../lib/supabase';

// Obtener el estado actual de la caja y sus movimientos
export const getCashStatus = async (req: Request, res: Response) => {
  try {
    const today = new Date().toLocaleString('en-CA', { timeZone: 'America/Santo_Domingo' }).split(',')[0];

    // 1. Obtener registro de control de hoy
    let { data: cashData, error: cashError } = await supabase
      .from('cash_control')
      .select('*')
      .eq('date', today)
      .maybeSingle();

    if (cashError) throw cashError;

    if (!cashData) {
      cashData = { id: null, opening_balance: 0, petty_cash: 0 };
    }

    // 2. Sumar todas las ventas EN EFECTIVO de hoy
    const { data: salesData, error: salesError } = await supabase
      .from('sales')
      .select('total_amount')
      .eq('payment_method', 'cash')
      .gte('created_at', `${today}T00:00:00-04:00`)
      .lte('created_at', `${today}T23:59:59-04:00`);

    if (salesError) throw salesError;
    const totalCashSales = salesData?.reduce((acc, curr) => acc + (curr.total_amount || 0), 0) || 0;

    // 3. Obtener movimientos manuales (gastos, ingresos extra, retiros)
    let movements: any[] = [];
    let netMovements = 0;

    if (cashData.id) {
      const { data: moveData, error: moveError } = await supabase
        .from('cash_movements')
        .select('*')
        .eq('cash_control_id', cashData.id)
        .order('created_at', { ascending: false });

      if (moveError) throw moveError;
      movements = moveData || [];

      movements.forEach(m => {
        if (m.type === 'income') netMovements += Number(m.amount);
        else netMovements -= Number(m.amount); // expense or withdrawal
      });
    }

    res.json({
      id: cashData.id,
      opening_balance: cashData.opening_balance,
      petty_cash: cashData.petty_cash,
      total_cash_sales: totalCashSales,
      movements: movements,
      net_movements: netMovements,
      expected_cash_total: Number(cashData.opening_balance) + totalCashSales + netMovements
    });

  } catch (error: any) {
    console.error('Error in getCashStatus:', error);
    res.status(500).json({ error: error.message });
  }
};

// Registrar un movimiento manual (Gasto, Ingreso, Retiro)
export const addCashMovement = async (req: Request, res: Response) => {
  const { type, amount, description } = req.body;
  const today = new Date().toLocaleString('en-CA', { timeZone: 'America/Santo_Domingo' }).split(',')[0];

  try {
    // Asegurar que exista el registro de hoy
    let { data: cashData } = await supabase
      .from('cash_control')
      .select('id')
      .eq('date', today)
      .maybeSingle();

    if (!cashData) {
      const { data: newData, error: createError } = await supabase
        .from('cash_control')
        .insert({ date: today, opening_balance: 0, petty_cash: 0 })
        .select()
        .single();
      
      if (createError) throw createError;
      cashData = newData;
    }

    const { error: moveError } = await supabase
      .from('cash_movements')
      .insert({
        cash_control_id: cashData!.id,
        type,
        amount: parseFloat(amount),
        description
      });

    if (moveError) throw moveError;
    res.status(201).json({ message: 'Movimiento registrado correctamente' });

  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
};

// Inicializar o actualizar fondo de caja
export const updateCashSettings = async (req: Request, res: Response) => {
  const { opening_balance, petty_cash } = req.body;
  const today = new Date().toLocaleString('en-CA', { timeZone: 'America/Santo_Domingo' }).split(',')[0];

  try {
    const { data, error } = await supabase
      .from('cash_control')
      .upsert({ 
        date: today,
        opening_balance: parseFloat(opening_balance) || 0,
        petty_cash: parseFloat(petty_cash) || 0
      })
      .select();

    if (error) throw error;
    res.json({ message: 'Caja actualizada correctamente', data });

  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
};
