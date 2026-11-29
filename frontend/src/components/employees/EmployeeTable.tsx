import { Shield, CheckCircle2, XCircle, Edit2 } from 'lucide-react';
import type { Employee } from '../../types';

interface EmployeeTableProps {
  employees: Employee[];
  onEdit: (employee: Employee) => void;
}

const roleBadgeClass = (role: Employee['role']) =>
  role === 'admin' ? 'bg-indigo-100 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300' :
  role === 'supervisor' ? 'bg-cyan-100 dark:bg-cyan-900/30 text-cyan-700 dark:text-cyan-300' :
  'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400';

export const EmployeeTable = ({ employees, onEdit }: EmployeeTableProps) => (
  <div className="overflow-x-auto">
    <table className="w-full text-left text-sm">
      <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-500 font-bold uppercase text-[10px] tracking-widest">
        <tr>
          <th className="px-6 py-4">Nombre y Usuario</th>
          <th className="px-6 py-4 text-center">Rol Asignado</th>
          <th className="px-6 py-4 text-center">Estado</th>
          <th className="px-6 py-4 text-right">Acciones</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
        {employees.map(emp => (
          <tr key={emp.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
            <td className="px-6 py-4">
              <div className="font-bold text-slate-900 dark:text-white">{emp.full_name || 'Sin nombre'}</div>
              <div className="flex items-center gap-2 mt-0.5">
                <div className="text-xs text-slate-400 font-medium lowercase italic">{emp.email}</div>
                {emp.username && (
                  <div className="text-[10px] bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded text-slate-500 font-bold tracking-tight border dark:border-slate-700">@{emp.username}</div>
                )}
              </div>
            </td>
            <td className="px-6 py-4 flex justify-center">
              <span className={`px-2 py-1 rounded-md text-[10px] font-black flex items-center gap-1.5 uppercase tracking-tighter ${roleBadgeClass(emp.role)}`}>
                <Shield size={12} />
                {emp.role}
              </span>
            </td>
            <td className="px-6 py-4 text-center">
              <div className="flex justify-center">
                {emp.is_active !== false ? (
                  <div className="text-emerald-600 flex items-center gap-1 font-black text-[10px] uppercase">
                    <CheckCircle2 size={14} /> Activo
                  </div>
                ) : (
                  <div className="text-rose-500 flex items-center gap-1 font-black text-[10px] uppercase">
                    <XCircle size={14} /> Bloqueado
                  </div>
                )}
              </div>
            </td>
            <td className="px-6 py-4 text-right">
              <button
                type="button"
                aria-label={`Editar ${emp.full_name || emp.email}`}
                onClick={() => onEdit(emp)}
                className="p-2 text-slate-400 hover:text-primary-600 transition-colors"
              >
                <Edit2 size={18} />
              </button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);
