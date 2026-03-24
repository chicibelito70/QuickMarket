import React, { useState } from 'react';
import { UserPlus, Search, Shield, MoreVertical, CheckCircle2, XCircle } from 'lucide-react';

const Employees = () => {
  const [employees] = useState([
    { id: '1', name: 'Juan Pérez', email: 'juan@minimarket.com', role: 'admin', status: 'active' },
    { id: '2', name: 'Maria Lopez', email: 'maria@minimarket.com', role: 'cashier', status: 'active' },
    { id: '3', name: 'Pedro Ruiz', email: 'pedro@minimarket.com', role: 'supervisor', status: 'inactive' },
  ]);

  return (
    <div className="p-4 lg:p-8 flex flex-col gap-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Gestión de Empleados</h1>
          <p className="text-slate-500 text-sm">Administra usuarios, roles y permisos de acceso</p>
        </div>
        <button className="flex items-center gap-2 bg-primary-600 text-white px-4 py-2 rounded-lg font-medium hover:bg-primary-700 transition-colors">
          <UserPlus size={20} />
          Nuevo Empleado
        </button>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-2.5 text-slate-400" size={18} />
            <input 
              type="text" 
              placeholder="Buscar empleado..." 
              className="pl-10 pr-4 py-2 w-full border border-slate-200 rounded-lg text-sm"
            />
          </div>
        </div>
        
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-slate-500 font-semibold uppercase text-xs">
            <tr>
              <th className="px-6 py-4">Empleado</th>
              <th className="px-6 py-4">Rol</th>
              <th className="px-6 py-4">Estado</th>
              <th className="px-6 py-4 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {employees.map(emp => (
              <tr key={emp.id} className="hover:bg-slate-50 transition-colors">
                <td className="px-6 py-4">
                  <div className="font-bold text-slate-900">{emp.name}</div>
                  <div className="text-xs text-slate-500">{emp.email}</div>
                </td>
                <td className="px-6 py-4">
                  <span className={`px-2 py-1 rounded-full text-xs font-bold flex items-center gap-1 w-fit ${
                    emp.role === 'admin' ? 'bg-purple-100 text-purple-700' : 
                    emp.role === 'supervisor' ? 'bg-blue-100 text-blue-700' : 'bg-slate-100 text-slate-700'
                  }`}>
                    <Shield size={12} />
                    {emp.role.toUpperCase()}
                  </span>
                </td>
                <td className="px-6 py-4">
                  {emp.status === 'active' ? (
                    <div className="flex items-center gap-1 text-green-600 font-medium">
                      <CheckCircle2 size={16} />
                      Activo
                    </div>
                  ) : (
                    <div className="flex items-center gap-1 text-slate-400 font-medium">
                      <XCircle size={16} />
                      Inactivo
                    </div>
                  )}
                </td>
                <td className="px-6 py-4 text-right">
                  <button className="text-slate-400 hover:text-slate-600">
                    <MoreVertical size={20} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default Employees;
