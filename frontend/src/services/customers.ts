import { supabase } from '../lib/supabase';

export interface Customer {
  id: string;
  name: string;
  phone: string;
  address: string;
  credit_limit: number;
  balance: number;
  created_at?: string;
}

export const listCustomers = async (): Promise<Customer[]> => {
  const { data, error } = await supabase
    .from('customers')
    .select('*')
    .order('name', { ascending: true });
  if (error) throw error;
  return (data ?? []) as Customer[];
};

export const createCustomer = async (input: {
  name: string;
  phone?: string;
  address?: string;
  credit_limit?: number;
}): Promise<Customer> => {
  const { data, error } = await supabase
    .from('customers')
    .insert({
      name: input.name.trim(),
      phone: input.phone?.trim() ?? '',
      address: input.address?.trim() ?? '',
      credit_limit: Number(input.credit_limit ?? 0),
      balance: 0,
    })
    .select('*')
    .single();
  if (error) throw error;
  return data as Customer;
};

export const recordCustomerTransaction = async (
  customer: Customer,
  amount: number,
  type: 'charge' | 'payment',
  note = '',
): Promise<Customer> => {
  const nextBalance = type === 'charge'
    ? Number(customer.balance) + amount
    : Math.max(0, Number(customer.balance) - amount);

  const { error: payError } = await supabase
    .from('customer_payments')
    .insert({ customer_id: customer.id, amount, type, note });
  if (payError) throw payError;

  const { data, error } = await supabase
    .from('customers')
    .update({ balance: nextBalance, updated_at: new Date().toISOString() })
    .eq('id', customer.id)
    .select('*')
    .single();
  if (error) throw error;
  return data as Customer;
};
