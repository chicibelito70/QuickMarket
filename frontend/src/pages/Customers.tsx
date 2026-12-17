import React, { useEffect, useState } from 'react';
import { UserPlus, DollarSign, PlusCircle, Loader2, Users } from 'lucide-react';
import { createCustomer, listCustomers, recordCustomerTransaction, type Customer } from '../services/customers';
import { getErrorMessage } from '../lib/errors';
import { toast } from '../store/useToastStore';

const Customers: React.FC = () => {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    try {
      setCustomers(await listCustomers());
    } catch (err) {
      toast.error(getErrorMessage(err, 'No se pudieron cargar los clientes.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      const created = await createCustomer({ name, phone });
      setCustomers(prev => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
      setName('');
      setPhone('');
      toast.success('Cliente registrado.');
    } catch (err) {
      toast.error(getErrorMessage(err, 'No se pudo registrar el cliente.'));
    } finally {
      setSaving(false);
    }
  };

  const handleTx = async (customer: Customer, type: 'charge' | 'payment') => {
    const label = type === 'charge' ? 'Monto a fiar ($)' : 'Monto a abonar ($)';
    const raw = window.prompt(`${label} para ${customer.name}:`);
    if (!raw) return;
    const amount = Number(raw);
    if (!Number.isFinite(amount) || amount <= 0) {
      toast.error('Ingresa un monto válido mayor a 0.');
      return;
    }
    try {
      const updated = await recordCustomerTransaction(customer, amount, type);
      setCustomers(prev => prev.map(c => (c.id === updated.id ? updated : c)));
      toast.success(type === 'charge' ? 'Fiado registrado.' : 'Abono registrado.');
    } catch (err) {
      toast.error(getErrorMessage(err, 'No se pudo registrar el movimiento.'));
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
          <Users size={24} className="text-primary-600" />
          Clientes y Fiado
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Control de cuentas por cobrar y abonos de clientes frecuentes.
        </p>
      </div>

      <form onSubmit={handleCreate} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 flex flex-wrap gap-3 items-end">
        <div className="flex-1 min-w-[200px]">
          <label className="block text-xs font-bold uppercase text-slate-500 mb-1">Nombre del Cliente</label>
          <input
            type="text"
            required
            value={name}
            onChange={e => setName(e.target.value)}
            placeholder="Ej. Juan Pérez"
            className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm"
          />
        </div>
        <div className="w-48">
          <label className="block text-xs font-bold uppercase text-slate-500 mb-1">Teléfono</label>
          <input
            type="text"
            value={phone}
            onChange={e => setPhone(e.target.value)}
            placeholder="(809) 000-0000"
            className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm"
          />
        </div>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary-600 hover:bg-primary-700 text-white font-bold text-sm disabled:opacity-60"
        >
          {saving ? <Loader2 className="animate-spin" size={16} /> : <UserPlus size={16} />}
          Agregar Cliente
        </button>
      </form>

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-slate-400 text-sm">Cargando clientes...</div>
        ) : customers.length === 0 ? (
          <div className="p-10 text-center text-slate-400 text-sm">No hay clientes registrados.</div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-slate-50 dark:bg-slate-800/60 text-left text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Cliente</th>
                <th className="px-4 py-3">Teléfono</th>
                <th className="px-4 py-3 text-right">Saldo Pendiente</th>
                <th className="px-4 py-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {customers.map(c => (
                <tr key={c.id}>
                  <td className="px-4 py-3 font-semibold text-slate-800 dark:text-white">{c.name}</td>
                  <td className="px-4 py-3 text-slate-500">{c.phone || '—'}</td>
                  <td className="px-4 py-3 text-right font-bold text-amber-600 dark:text-amber-400">
                    ${Number(c.balance).toFixed(2)}
                  </td>
                  <td className="px-4 py-3 text-right space-x-2">
                    <button
                      type="button"
                      onClick={() => handleTx(c, 'charge')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 font-semibold text-xs hover:bg-amber-500/20"
                    >
                      <PlusCircle size={14} /> Fiar
                    </button>
                    <button
                      type="button"
                      onClick={() => handleTx(c, 'payment')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-semibold text-xs hover:bg-emerald-500/20"
                    >
                      <DollarSign size={14} /> Abonar
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

export default Customers;
