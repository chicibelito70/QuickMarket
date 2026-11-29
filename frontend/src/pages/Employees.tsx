import React, { useState, useEffect, useCallback } from 'react';
import { UserPlus, Search, Loader2 } from 'lucide-react';
import { EmployeeTable } from '../components/employees/EmployeeTable';
import { EmployeeFormModal } from '../components/employees/EmployeeFormModal';
import { EmployeeFormState, EMPTY_EMPLOYEE_FORM } from '../components/employees/employeeForm';
import { createEmployee, listEmployees, updateEmployee } from '../services/employees';
import { getErrorMessage } from '../lib/errors';
import { toast } from '../store/useToastStore';
import type { Employee } from '../types';
import React, { useState, useEffect } from 'react';
import { UserPlus, Search, Shield, MoreVertical, CheckCircle2, XCircle, Loader2, Edit2, Key, Mail, User } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuthStore } from '../store/useAuthStore';

interface Employee {
  id: string;
  full_name: string;
  email: string;
  username?: string;
  role: string;
  is_active: boolean;
}

const INITIAL_FORM = {
  full_name: '',
  email: '',
  username: '',
  password: '',
  role: 'cashier',
  is_active: true
};

const Employees = () => {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [formData, setFormData] = useState<EmployeeFormState>(EMPTY_EMPLOYEE_FORM);
  const [saving, setSaving] = useState(false);

  const fetchEmployees = useCallback(async () => {
    setLoading(true);
    try {
      setEmployees(await listEmployees());
    } catch (err) {
      console.error('Error:', err);
      toast.error(getErrorMessage(err, 'No se pudieron cargar los empleados'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchEmployees();
  }, [fetchEmployees]);

  const handleOpenModal = (emp?: Employee) => {
    if (emp) {
      setEditingEmployee(emp);
      setFormData({
        full_name: emp.full_name || '',
        email: emp.email || '',
        username: emp.username || '',
        password: '',
        role: emp.role || 'cashier',
        is_active: emp.is_active ?? true
      });
    } else {
      setEditingEmployee(null);
      setFormData(EMPTY_EMPLOYEE_FORM);
    }
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    const fullName = formData.full_name.trim();
    const username = formData.username.trim() || null;

    try {
      if (editingEmployee) {
        await updateEmployee(editingEmployee.id, {
          full_name: fullName,
          username,
          role: formData.role,
          is_active: formData.is_active
      const { session } = useAuthStore.getState();
      const token = session?.access_token;
      
      const apiUrl = `http://${window.location.hostname}:3000/api/employees`;
      
      if (editingEmployee) {
        // UPDATE Existing Profile (via Backend Admin API)
        const response = await fetch(`${apiUrl}/${editingEmployee.id}`, {
          method: 'PATCH',
          headers: { 
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({
            full_name: cleanFullName,
            username: cleanUsername,
            role: formData.role,
            is_active: formData.is_active
          })
        });
        toast.success('Perfil actualizado exitosamente.');
      } else {
        await createEmployee({
          email: formData.email.trim(),
          username,
          password: formData.password,
          full_name: fullName,
          role: formData.role
        // CREATE New Employee (via Backend Admin API)
        const response = await fetch(apiUrl, {
          method: 'POST',
          headers: { 
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({
            email: cleanEmail,
            username: cleanUsername,
            password: formData.password,
            full_name: cleanFullName,
            role: formData.role
          })
        });
        toast.success('Empleado creado exitosamente.');
      }

      setIsModalOpen(false);
      fetchEmployees();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const term = searchTerm.toLowerCase();
  const filteredEmployees = employees.filter(emp =>
    emp.full_name?.toLowerCase().includes(term) ||
    emp.email?.toLowerCase().includes(term) ||
    emp.username?.toLowerCase().includes(term)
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
              placeholder="Buscar por nombre, correo o usuario..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10 pr-4 py-2 w-full border border-slate-200 dark:border-slate-700 rounded-lg text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-primary-500 transition-all font-medium"
            />
          </div>
        </div>

        <EmployeeTable employees={filteredEmployees} onEdit={handleOpenModal} />
      </div>

      {isModalOpen && (
        <EmployeeFormModal
          isEditing={editingEmployee !== null}
          form={formData}
          saving={saving}
          onChange={setFormData}
          onSubmit={handleSubmit}
          onClose={() => setIsModalOpen(false)}
        />
      )}
    </div>
  );
};

export default Employees;
