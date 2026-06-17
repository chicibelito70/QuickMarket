import { Request, Response } from 'express';
import { supabase } from '../lib/supabase';

// Obtener el estado actual de la caja y sus movimientos
export const getCashStatus = async (req: Request, res: Response) => {
  try {
    // Usar fecha en formato ISO YYYY-MM-DD basado en el cliente para consistencia
    const today = new Date().toISOString().split('T')[0];

    // 1. Obtener registro de control de hoy
    const tenantId = req.profile?.tenant_id;
    let cashQuery = supabase
      .from('cash_control')
      .select('*')
      .eq('date', today);

    if (req.profile?.role !== 'master' && tenantId) {
      cashQuery = cashQuery.eq('tenant_id', tenantId);
    }

    let { data: cashData, error: cashError } = await cashQuery.maybeSingle();

    if (cashError) throw cashError;

    if (!cashData) {
      cashData = { id: null, opening_balance: 0, petty_cash: 0 };
    }

    // 2. Sumar ÚNICAMENTE las ventas EN EFECTIVO de hoy (Ignorar Tarjeta/Transferencia)
    const salesQuery = supabase
      .from('sales')
      .select('total_amount')
      .eq('payment_method', 'cash')
      .gte('created_at', `${today}T00:00:00Z`) // Comparar contra UTC para evitar desfases
      .lte('created_at', `${today}T23:59:59Z`);

    if (req.profile?.role !== 'master' && tenantId) {
      salesQuery.eq('tenant_id', tenantId);
    }

    const { data: salesData, error: salesError } = await salesQuery;

    if (salesError) throw salesError;
    const totalCashSales = salesData?.reduce((acc, curr) => acc + Number(curr.total_amount || 0), 0) || 0;

    // 3. Obtener movimientos manuales (gastos, ingresos extra, retiros)
    let movements: any[] = [];
    let netMovements = 0;

    if (cashData.id) {
      const movementQuery = supabase
        .from('cash_movements')
        .select('*')
        .eq('cash_control_id', cashData.id)
        .order('created_at', { ascending: false });

      if (req.profile?.role !== 'master' && tenantId) {
        movementQuery.eq('tenant_id', tenantId);
      }

      const { data: moveData, error: moveError } = await movementQuery;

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
      expected_cash_total: (Number(cashData.opening_balance) || 0) + totalCashSales + netMovements,
      status: cashData.status || 'open',
      closed_at: cashData.closed_at,
      real_cash_total: cashData.real_cash_total,
      difference: cashData.difference
    });

  } catch (error: any) {
    console.error('Error in getCashStatus:', error);
    res.status(500).json({ error: error.message });
  }
};

// Registrar un movimiento manual (Gasto, Ingreso, Retiro)
export const addCashMovement = async (req: Request, res: Response) => {
  const { type, amount, description } = req.body;
  const today = new Date().toISOString().split('T')[0];

  try {
    // Asegurar que exista el registro de hoy
    const tenantId = req.profile?.tenant_id;
    let cashQuery = supabase
      .from('cash_control')
      .select('id')
      .eq('date', today);

    if (req.profile?.role !== 'master' && tenantId) {
      cashQuery = cashQuery.eq('tenant_id', tenantId);
    }

    let { data: cashData } = await cashQuery.maybeSingle();

    if (!cashData) {
      const { data: newData, error: createError } = await supabase
        .from('cash_control')
        .insert({ date: today, tenant_id: tenantId, opening_balance: 0, petty_cash: 0 })
        .select()
        .single();
      
      if (createError) throw createError;
      cashData = newData;
    }

    const { error: moveError } = await supabase
      .from('cash_movements')
      .insert({
        cash_control_id: cashData!.id,
        tenant_id: tenantId,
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
  const today = new Date().toISOString().split('T')[0];
  const tenantId = req.profile?.tenant_id;

  try {
    const { data, error } = await supabase
      .from('cash_control')
      .upsert({ 
        date: today,
        tenant_id: tenantId,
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
// Cerrar el turno y registrar arqueo
export const closeShift = async (req: Request, res: Response) => {
  const { real_cash_total } = req.body;
  const today = new Date().toISOString().split('T')[0];
  const tenantId = req.profile?.tenant_id;

  try {
    // 1. Obtener el estado actual para calcular la diferencia
    const cashQuery = supabase
      .from('cash_control')
      .select('*')
      .eq('date', today);

    if (req.profile?.role !== 'master' && tenantId) {
      cashQuery.eq('tenant_id', tenantId);
    }

    const { data: cashData, error: fetchError } = await cashQuery.single();

    if (fetchError || !cashData) throw new Error('No hay una caja abierta para hoy');

    // 2. Calcular diferencia (SOLO EFECTIVO)
    const salesQuery = supabase
      .from('sales')
      .select('total_amount')
      .eq('payment_method', 'cash')
      .gte('created_at', `${today}T00:00:00Z`)
      .lte('created_at', `${today}T23:59:59Z`);

    if (req.profile?.role !== 'master' && tenantId) {
      salesQuery.eq('tenant_id', tenantId);
    }

    const { data: salesData } = await salesQuery;

    const movementQuery = supabase
      .from('cash_movements')
      .select('amount, type')
      .eq('cash_control_id', cashData.id);

    if (req.profile?.role !== 'master' && tenantId) {
      movementQuery.eq('tenant_id', tenantId);
    }

    const { data: moveData } = await movementQuery;

    const totalSales = salesData?.reduce((a, s) => a + (s.total_amount || 0), 0) || 0;
    let netMoves = 0;
    moveData?.forEach(m => {
      if (m.type === 'income') netMoves += Number(m.amount);
      else netMoves -= Number(m.amount);
    });

    const expectedTotal = Number(cashData.opening_balance) + totalSales + netMoves;
    const difference = Number(real_cash_total) - expectedTotal;

    // 3. Actualizar registro
    const { error: updateError } = await supabase
      .from('cash_control')
      .update({
        status: 'closed',
        closed_at: new Date().toISOString(),
        real_cash_total: parseFloat(real_cash_total),
        difference: difference
      })
      .eq('id', cashData.id);

    if (updateError) throw updateError;

    res.json({ message: 'Turno cerrado existosamente', difference });

  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
};
