import React, { useState, useEffect } from 'react';
import { UserPlus, Search, Shield, MoreVertical, CheckCircle2, XCircle, Loader2, Edit2, Key, Mail } from 'lucide-react';
import { supabase } from '../lib/supabase';

interface Employee {
  id: string;
  full_name: string;
  email: string;
  role: string;
  is_active: boolean;
}

const INITIAL_FORM = {
  full_name: '',
  email: '',
  password: '',
  role: 'cashier',
  is_active: true
};

const Employees = () => {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  
  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchEmployees();
  }, []);

  const fetchEmployees = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .order('full_name', { ascending: true });

    if (error) console.error('Error:', error);
    else setEmployees(data || []);
    setLoading(false);
  };

  const handleOpenModal = (emp?: Employee) => {
    if (emp) {
      setEditingEmployee(emp);
      setFormData({
        full_name: emp.full_name || '',
        email: emp.email || '',
        password: '',
        role: emp.role || 'cashier',
        is_active: emp.is_active ?? true
      });
    } else {
      setEditingEmployee(null);
      setFormData(INITIAL_FORM);
    }
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    try {
      if (editingEmployee) {
        // UPDATE Existing Profile (Client-side Supabase)
        const { error } = await supabase
          .from('profiles')
          .update({
            full_name: formData.full_name,
            role: formData.role,
            is_active: formData.is_active
          })
          .eq('id', editingEmployee.id);
        if (error) throw error;
        // CREATE New Employee (via Backend Admin API)
        const apiUrl = `http://${window.location.hostname}:3000/api/employees`;
        const response = await fetch(apiUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: formData.email,
            password: formData.password,
            full_name: formData.full_name,
            role: formData.role
          })
        });
        
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Error al crear empleado');
        
        alert('✅ Empleado creado exitosamente.');
      }
      
      setIsModalOpen(false);
      fetchEmployees();
    } catch (err: any) {
      alert('Error: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  const filteredEmployees = employees.filter(emp => 
    emp.full_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    emp.email?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center min-h-[400px]">
        <Loader2 className="animate-spin text-primary-600" size={48} />
      </div>
    );
  }

  return (
    <div className="p-4 lg:p-8 flex flex-col gap-6 transition-colors duration-300">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white uppercase tracking-tight">Gestión de Personal</h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm font-medium">Control total sobre usuarios y permisos</p>
        </div>
        <button 
          onClick={() => handleOpenModal()}
          className="flex items-center gap-2 bg-primary-600 text-white px-4 py-2 rounded-lg font-bold hover:bg-primary-700 transition-all shadow-lg shadow-primary-500/20"
        >
          <UserPlus size={20} />
          <span className="hidden sm:inline">Nuevo Empleado</span>
        </button>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-100 dark:border-slate-800">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 text-slate-400" size={18} />
            <input 
              type="text" 
              placeholder="Buscar personal..." 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10 pr-4 py-2 w-full border border-slate-200 dark:border-slate-700 rounded-lg text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-primary-500 transition-all font-medium"
            />
          </div>
        </div>
        
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-500 font-bold uppercase text-[10px] tracking-widest">
              <tr>
                <th className="px-6 py-4">Nombre y Correo</th>
                <th className="px-6 py-4 text-center">Rol Asignado</th>
                <th className="px-6 py-4 text-center">Estado</th>
                <th className="px-6 py-4 text-right">Editar</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredEmployees.map(emp => (
                <tr key={emp.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                  <td className="px-6 py-4">
                    <div className="font-bold text-slate-900 dark:text-white">{emp.full_name || 'Sin nombre'}</div>
                    <div className="text-xs text-slate-400 font-medium lowercase italic">{emp.email}</div>
                  </td>
                  <td className="px-6 py-4 flex justify-center">
                    <span className={`px-2 py-1 rounded-md text-[10px] font-black flex items-center gap-1.5 uppercase tracking-tighter ${
                      emp.role === 'admin' ? 'bg-indigo-100 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300' : 
                      emp.role === 'supervisor' ? 'bg-cyan-100 dark:bg-cyan-900/30 text-cyan-700 dark:text-cyan-300' : 
                      'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                    }`}>
                      <Shield size={12} />
                      {emp.role}
                    </span>
                  </td>
                  <td className="px-6 py-4">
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
                      onClick={() => handleOpenModal(emp)}
                      className="p-2 text-slate-400 hover:text-primary-600"
                    >
                      <Edit2 size={18} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Employee Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50/50 dark:bg-slate-800/30">
              <h2 className="text-xl font-black text-slate-800 dark:text-white uppercase tracking-tight">
                {editingEmployee ? 'Perfil de Empleado' : 'Registrar Nuevo Empleado'}
              </h2>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600 transition-transform hover:rotate-90">
                <XCircle size={24} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2 space-y-1">
                  <label className="text-xs font-black text-slate-500 uppercase tracking-widest">Nombre Completo</label>
                  <input 
                    required
                    type="text" 
                    value={formData.full_name}
                    onChange={(e) => setFormData({...formData, full_name: e.target.value})}
                    placeholder="Ej: Juan Pérez"
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-primary-500 font-bold"
                  />
                </div>

                {!editingEmployee && (
                  <>
                    <div className="space-y-1">
                      <label className="text-xs font-black text-slate-500 uppercase tracking-widest">Correo Electrónico</label>
                      <div className="relative">
                        <Mail className="absolute left-3 top-3 text-slate-400" size={18} />
                        <input 
                          required
                          type="email" 
                          autoComplete="off"
                          value={formData.email}
                          onChange={(e) => setFormData({...formData, email: e.target.value})}
                          placeholder="juan@market.com"
                          className="w-full pl-10 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-primary-500 font-bold"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-black text-slate-500 uppercase tracking-widest">Contraseña Acceso</label>
                      <div className="relative">
                        <Key className="absolute left-3 top-3 text-slate-400" size={18} />
                        <input 
                          required
                          type="password" 
                          autoComplete="new-password"
                          value={formData.password}
                          onChange={(e) => setFormData({...formData, password: e.target.value})}
                          placeholder="********"
                          className="w-full pl-10 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-primary-500 font-bold"
                        />
                      </div>
                    </div>
                  </>
                )}

                <div className="sm:col-span-2 space-y-1">
                  <label className="text-xs font-black text-slate-500 uppercase tracking-widest">Rol en el Sistema</label>
                  <div className="flex gap-2">
                    {['cashier', 'supervisor', 'admin'].map((role) => (
                      <button
                        key={role}
                        type="button"
                        onClick={() => setFormData({...formData, role})}
                        className={`flex-1 py-3 rounded-xl text-[10px] font-black uppercase transition-all border ${
                          formData.role === role 
                            ? 'bg-primary-600 border-primary-600 text-white shadow-lg shadow-primary-500/30' 
                            : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-400'
                        }`}
                      >
                        {role === 'cashier' ? 'Cajero' : role === 'supervisor' ? 'Superv.' : 'Admin'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {editingEmployee && (
                <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-800/50 rounded-2xl">
                    <div className="flex items-center gap-3">
                      <div className={`p-2 rounded-lg ${formData.is_active ? 'bg-emerald-100 text-emerald-600' : 'bg-rose-100 text-rose-600'}`}>
                        {formData.is_active ? <CheckCircle2 size={24} /> : <XCircle size={24} />}
                      </div>
                      <div>
                        <div className="text-sm font-black text-slate-800 dark:text-white uppercase tracking-tighter">Estado de Acceso</div>
                        <div className="text-xs font-bold text-slate-400">{formData.is_active ? 'Permitido' : 'Restringido'}</div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setFormData({...formData, is_active: !formData.is_active})}
                      className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors ${formData.is_active ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-700'}`}
                    >
                      <span className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${formData.is_active ? 'translate-x-6' : 'translate-x-1'}`} />
                    </button>
                  </div>
                </div>
              )}

              <div className="flex gap-3 pt-4">
                <button 
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 py-3.5 text-slate-400 font-black uppercase text-xs hover:text-slate-600 transition-colors"
                >
                  Cancelar
                </button>
                <button 
                  type="submit"
                  disabled={saving}
                  className="flex-1 bg-primary-600 text-white py-3.5 rounded-xl font-black uppercase text-xs hover:bg-primary-700 transition-all shadow-xl shadow-primary-500/30 flex items-center justify-center gap-2"
                >
                  {saving ? <Loader2 className="animate-spin" size={20} /> : editingEmployee ? 'Guardar Cambios' : 'Registrar Empleado'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Employees;
