import React from 'react';
import { CheckCircle2, XCircle, Loader2, Key, Mail, User } from 'lucide-react';
import type { Role } from '../../types';
import type { EmployeeFormState } from './employeeForm';

const ROLES: { value: Role; label: string }[] = [
  { value: 'cashier', label: 'Cajero' },
  { value: 'supervisor', label: 'Superv.' },
  { value: 'admin', label: 'Admin' },
];

interface EmployeeFormModalProps {
  isEditing: boolean;
  /** El admin edita su propio perfil: no puede cambiar su rol ni desactivarse. */
  isSelf?: boolean;
  form: EmployeeFormState;
  saving: boolean;
  onChange: (form: EmployeeFormState) => void;
  onSubmit: (e: React.FormEvent) => void;
  onClose: () => void;
}

const labelClass = 'text-xs font-black text-slate-500 uppercase tracking-widest ml-1';
const inputClass = 'w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-primary-500 font-bold transition-all';

export const EmployeeFormModal = ({ isEditing, isSelf = false, form, saving, onChange, onSubmit, onClose }: EmployeeFormModalProps) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
    <div role="dialog" aria-modal="true" aria-labelledby="employee-modal-title" className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
      <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50/50 dark:bg-slate-800/30">
        <h2 id="employee-modal-title" className="text-xl font-black text-slate-800 dark:text-white uppercase tracking-tight">
          {isEditing ? 'Perfil de Empleado' : 'Registrar Nuevo Empleado'}
        </h2>
        <button type="button" aria-label="Cerrar" onClick={onClose} className="text-slate-400 hover:text-slate-600 transition-transform hover:rotate-90">
          <XCircle size={24} />
        </button>
      </div>

      <form onSubmit={onSubmit} className="p-6 space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2 space-y-1">
            <label htmlFor="emp-name" className={labelClass}>Nombre Completo</label>
            <input
              id="emp-name"
              required
              type="text"
              value={form.full_name}
              onChange={(e) => onChange({ ...form, full_name: e.target.value })}
              placeholder="Ej: Juan Pérez"
              className={inputClass}
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="emp-username" className={labelClass}>Nombre de Usuario</label>
            <div className="relative">
              <User className="absolute left-3 top-3 text-slate-400" size={18} />
              <input
                id="emp-username"
                type="text"
                value={form.username}
                onChange={(e) => onChange({ ...form, username: e.target.value.toLowerCase().replace(/\s/g, '') })}
                placeholder="ej: juan.perez"
                className={`pl-10 ${inputClass}`}
              />
            </div>
          </div>

          {!isEditing ? (
            <>
              <div className="space-y-1">
                <label htmlFor="emp-email" className={labelClass}>Correo Electrónico</label>
                <div className="relative">
                  <Mail className="absolute left-3 top-3 text-slate-400" size={18} />
                  <input
                    id="emp-email"
                    required
                    type="email"
                    autoComplete="off"
                    value={form.email}
                    onChange={(e) => onChange({ ...form, email: e.target.value })}
                    placeholder="juan@market.com"
                    className={`pl-10 ${inputClass}`}
                  />
                </div>
              </div>

              <div className="space-y-1 sm:col-span-2">
                <label htmlFor="emp-password" className={labelClass}>Contraseña Acceso</label>
                <div className="relative">
                  <Key className="absolute left-3 top-3 text-slate-400" size={18} />
                  <input
                    id="emp-password"
                    required
                    type="password"
                    minLength={8}
                    autoComplete="new-password"
                    value={form.password}
                    onChange={(e) => onChange({ ...form, password: e.target.value })}
                    placeholder="••••••••"
                    className={`pl-10 ${inputClass}`}
                  />
                </div>
              </div>
            </>
          ) : (
            <div className="space-y-1">
              <label htmlFor="emp-email-ro" className={labelClass}>Correo (No Editable)</label>
              <div className="relative">
                <Mail className="absolute left-3 top-3 text-slate-300" size={18} />
                <input
                  id="emp-email-ro"
                  disabled
                  type="email"
                  value={form.email}
                  className="w-full pl-10 bg-slate-100 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-slate-400 cursor-not-allowed font-bold"
                />
              </div>
            </div>
          )}

          <div className="sm:col-span-2 space-y-1">
            <span className={labelClass}>Rol en el Sistema</span>
            <div className="flex gap-2">
              {ROLES.map(({ value, label }) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={form.role === value}
                  disabled={isSelf}
                  onClick={() => onChange({ ...form, role: value })}
                  className={`flex-1 py-3 rounded-xl text-[10px] font-black uppercase transition-all border ${
                    form.role === value
                      ? 'bg-primary-600 border-primary-600 text-white shadow-lg shadow-primary-500/30'
                      : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-400'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {isSelf && (
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">No puedes cambiar tu propio rol ni desactivar tu cuenta.</p>
        )}

        {isEditing && !isSelf && (
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-100 dark:border-slate-700/50">
              <div className="flex items-center gap-3">
                <div className={`p-2 rounded-lg ${form.is_active ? 'bg-emerald-100 text-emerald-600' : 'bg-rose-100 text-rose-600'}`}>
                  {form.is_active ? <CheckCircle2 size={24} /> : <XCircle size={24} />}
                </div>
                <div>
                  <div className="text-sm font-black text-slate-800 dark:text-white uppercase tracking-tighter leading-none">Estado de Acceso</div>
                  <div className="text-[10px] font-bold text-slate-400 uppercase mt-1">{form.is_active ? 'Permitido' : 'Restringido'}</div>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={form.is_active}
                aria-label="Estado de acceso"
                onClick={() => onChange({ ...form, is_active: !form.is_active })}
                className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors ${form.is_active ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-700'}`}
              >
                <span className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${form.is_active ? 'translate-x-6' : 'translate-x-1'}`} />
              </button>
            </div>
          </div>
        )}

        <div className="flex gap-3 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-3.5 text-slate-400 font-black uppercase text-xs hover:text-slate-600 transition-colors"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={saving}
            className="flex-1 bg-primary-600 text-white py-3.5 rounded-xl font-black uppercase text-xs hover:bg-primary-700 transition-all shadow-xl shadow-primary-500/30 flex items-center justify-center gap-2"
          >
            {saving ? <Loader2 className="animate-spin" size={20} /> : isEditing ? 'Guardar Cambios' : 'Registrar Empleado'}
          </button>
        </div>
      </form>
    </div>
  </div>
);
