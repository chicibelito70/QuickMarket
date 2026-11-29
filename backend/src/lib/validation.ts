import type { ZodTypeAny, z } from 'zod';
import { badRequest } from './httpError';

export interface ValidationIssue {
  path: string;
  message: string;
}

/**
 * Valida `input` con el esquema. Si falla, lanza un 400 con la lista de campos inválidos
 * (`{ error: 'Validación de entrada inválida', details: [{ path, message }] }`).
 */
export const parseInput = <S extends ZodTypeAny>(schema: S, input: unknown): z.infer<S> => {
  const result = schema.safeParse(input);
  if (!result.success) {
    const details: ValidationIssue[] = result.error.issues.map(issue => ({
      path: issue.path.join('.'),
      message: issue.message,
    }));
    throw badRequest('Validación de entrada inválida', details);
  }
  return result.data;
};
