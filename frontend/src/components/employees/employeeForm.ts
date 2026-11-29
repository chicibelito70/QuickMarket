import type { Role } from '../../types';

export interface EmployeeFormState {
  full_name: string;
  email: string;
  username: string;
  password: string;
  role: Role;
  is_active: boolean;
}

export const EMPTY_EMPLOYEE_FORM: EmployeeFormState = {
  full_name: '',
  email: '',
  username: '',
  password: '',
  role: 'cashier',
  is_active: true
};
