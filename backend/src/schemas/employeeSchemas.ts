import { z } from 'zod';

export const ROLES = ['admin', 'supervisor', 'cashier'] as const;

/** Usuario vacío -> null (así no choca con el índice único de `profiles.username`). */
const username = z
  .string()
  .trim()
  .toLowerCase()
  .max(50)
  .regex(/^[a-z0-9._-]*$/, 'solo letras, números, punto, guion y guion bajo')
  .nullish()
  .transform(v => (v ? v : null));

const fullName = z.string().trim().min(1, 'es obligatorio').max(100);

export const createEmployeeSchema = z.object({
  email: z.string().trim().toLowerCase().email('correo inválido').max(254),
  password: z.string().min(8, 'debe tener al menos 8 caracteres').max(72),
  full_name: fullName,
  username,
  role: z.enum(ROLES).default('cashier'),
});

export const updateEmployeeSchema = z
  .object({
    full_name: fullName.optional(),
    username: username.optional(),
    role: z.enum(ROLES).optional(),
    is_active: z.boolean().optional(),
  })
  .strict()
  .refine(v => Object.values(v).some(value => value !== undefined), 'No hay campos para actualizar');

export const employeeIdSchema = z.string().uuid('El ID del empleado no es válido.');
