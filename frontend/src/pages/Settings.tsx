import React, { useEffect, useState } from 'react';
import { Save, Loader2, Store, Receipt, Package, Shield, CheckCircle2, AlertCircle } from 'lucide-react';
import { getSettings, updateSettings, type ModulePermission, type RolePermissions, type StoreSettings } from '../services/settings';
import { getErrorMessage } from '../lib/errors';

const DEFAULT_ROLE_PERMISSIONS: RolePermissions = {
  supervisor: ['billing', 'cash', 'inventory', 'purchases', 'reports'],
  cashier: ['billing', 'cash'],
};

const MODULE_LABELS: { key: ModulePermission; label: string }[] = [
  { key: 'billing', label: 'Facturación (POS)' },
  { key: 'cash', label: 'Caja' },
  { key: 'inventory', label: 'Inventario' },
  { key: 'purchases', label: 'Compras' },
  { key: 'reports', label: 'Reportes' },
];

const Settings: React.FC = () => {
  const [form, setForm] = useState<StoreSettings>({
    store_name: 'QuickMarket',
    store_rnc: '',
    store_address: '',
    store_phone: '',
    receipt_footer: '¡Gracias por su compra!',
    tax_rate: 0.18,
    currency: 'DOP',
    default_min_stock: 10,
    require_cash_shift_for_billing: true,
    auto_print_receipt: true,
    enable_ncf: true,
    role_permissions: DEFAULT_ROLE_PERMISSIONS,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const data = await getSettings();
        if (active) setForm(data);
      } catch (err) {
        if (active) setError(getErrorMessage(err, 'No se pudo cargar la configuración.'));
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => { active = false; };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSaved(false);

    try {
      const updated = await updateSettings({
        store_name: form.store_name,
        store_rnc: form.store_rnc,
        store_address: form.store_address,
        store_phone: form.store_phone,
        receipt_footer: form.receipt_footer,
        tax_rate: Number(form.tax_rate),
        currency: form.currency,
        default_min_stock: Number(form.default_min_stock),
        require_cash_shift_for_billing: form.require_cash_shift_for_billing ?? true,
        auto_print_receipt: form.auto_print_receipt ?? true,
        enable_ncf: form.enable_ncf ?? true,
        role_permissions: form.role_permissions ?? DEFAULT_ROLE_PERMISSIONS,
      });
      setForm(updated);
      setSaved(true);
    } catch (err) {
      setError(getErrorMessage(err, 'No se pudo guardar la configuración.'));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-slate-400">
        <Loader2 className="animate-spin mr-2" size={20} />
        Cargando configuración...
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
          Configuración del Sistema
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Administra los datos del negocio, impuestos y parámetros generales.
        </p>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 text-sm font-semibold flex items-center gap-2">
          <AlertCircle size={18} />
          {error}
        </div>
      )}

      {saved && (
        <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-400 text-sm font-semibold flex items-center gap-2">
          <CheckCircle2 size={18} />
          Configuración guardada correctamente.
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4">
          <div className="flex items-center gap-2 text-slate-800 dark:text-white font-bold">
            <Store size={18} className="text-primary-600" />
            <h2>Datos del Negocio</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase text-slate-500 mb-1">Nombre del Negocio</label>
              <input
                type="text"
                required
                value={form.store_name}
                onChange={e => setForm({ ...form, store_name: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-slate-500 mb-1">RNC</label>
              <input
                type="text"
                value={form.store_rnc}
                onChange={e => setForm({ ...form, store_rnc: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm"
                placeholder="000-00000-0"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-slate-500 mb-1">Teléfono</label>
              <input
                type="text"
                value={form.store_phone}
                onChange={e => setForm({ ...form, store_phone: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm"
                placeholder="(809) 000-0000"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-slate-500 mb-1">Dirección</label>
              <input
                type="text"
                value={form.store_address}
                onChange={e => setForm({ ...form, store_address: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm"
              />
            </div>
          </div>
        </section>

        <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4">
          <div className="flex items-center gap-2 text-slate-800 dark:text-white font-bold">
            <Receipt size={18} className="text-primary-600" />
            <h2>Facturación e Impuestos</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase text-slate-500 mb-1">ITBIS (ej. 0.18 = 18%)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                max="1"
                required
                value={form.tax_rate}
                onChange={e => setForm({ ...form, tax_rate: Number(e.target.value) })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-slate-500 mb-1">Moneda</label>
              <input
                type="text"
                required
                value={form.currency}
                onChange={e => setForm({ ...form, currency: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-bold uppercase text-slate-500 mb-1">Mensaje pie de recibo</label>
              <input
                type="text"
                value={form.receipt_footer}
                onChange={e => setForm({ ...form, receipt_footer: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm"
              />
            </div>

            <div className="md:col-span-2 pt-2">
              <label className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.require_cash_shift_for_billing ?? true}
                  onChange={e => setForm({ ...form, require_cash_shift_for_billing: e.target.checked })}
                  className="rounded border-slate-300 text-primary-600 focus:ring-primary-500"
                />
                Exigir turno de caja abierto (monto inicial) para poder facturar
              </label>
            </div>

            <div className="md:col-span-2">
              <label className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.auto_print_receipt ?? true}
                  onChange={e => setForm({ ...form, auto_print_receipt: e.target.checked })}
                  className="rounded border-slate-300 text-primary-600 focus:ring-primary-500"
                />
                Generar/descargar recibo PDF automáticamente al completar la venta
              </label>
            </div>

            <div className="md:col-span-2">
              <label className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.enable_ncf ?? true}
                  onChange={e => setForm({ ...form, enable_ncf: e.target.checked })}
                  className="rounded border-slate-300 text-primary-600 focus:ring-primary-500"
                />
                Habilitar comprobantes fiscales (NCF / DGII) en Facturación
              </label>
            </div>
          </div>
        </section>

        <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4">
          <div className="flex items-center gap-2 text-slate-800 dark:text-white font-bold">
            <Package size={18} className="text-primary-600" />
            <h2>Inventario</h2>
          </div>

          <div className="max-w-xs">
            <label className="block text-xs font-bold uppercase text-slate-500 mb-1">Stock mínimo por defecto</label>
            <input
              type="number"
              min="0"
              required
              value={form.default_min_stock}
              onChange={e => setForm({ ...form, default_min_stock: Number(e.target.value) })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm"
            />
          </div>
        </section>

        <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4">
          <div className="flex items-center gap-2 text-slate-800 dark:text-white font-bold">
            <Shield size={18} className="text-primary-600" />
            <h2>Permisos por Rol</h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            El rol Administrador siempre tiene acceso completo. Configura los módulos visibles para Supervisor y Cajero.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {(['supervisor', 'cashier'] as const).map(roleKey => {
              const current = form.role_permissions?.[roleKey] ?? DEFAULT_ROLE_PERMISSIONS[roleKey];
              const toggle = (mod: ModulePermission) => {
                const next = current.includes(mod)
                  ? current.filter(m => m !== mod)
                  : [...current, mod];
                setForm({
                  ...form,
                  role_permissions: {
                    ...(form.role_permissions ?? DEFAULT_ROLE_PERMISSIONS),
                    [roleKey]: next,
                  },
                });
              };
              return (
                <div key={roleKey} className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2.5">
                  <h3 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
                    {roleKey === 'supervisor' ? 'Supervisor' : 'Cajero'}
                  </h3>
                  <div className="space-y-2">
                    {MODULE_LABELS.map(m => (
                      <label key={m.key} className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={current.includes(m.key)}
                          onChange={() => toggle(m.key)}
                          className="rounded border-slate-300 text-primary-600 focus:ring-primary-500"
                        />
                        {m.label}
                      </label>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-primary-600 hover:bg-primary-700 text-white font-bold text-sm transition-colors disabled:opacity-60"
          >
            {saving ? <Loader2 className="animate-spin" size={18} /> : <Save size={18} />}
            {saving ? 'Guardando...' : 'Guardar Configuración'}
          </button>
        </div>
      </form>
    </div>
  );
};

export default Settings;
