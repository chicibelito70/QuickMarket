import { Response } from 'express';
import { ZodError } from 'zod';

export const handleError = (res: Response, error: unknown, status = 500) => {
  const message = error instanceof Error ? error.message : typeof error === 'string' ? error : 'Error interno del servidor';
  if (status >= 500) {
    console.error('Unhandled server error:', error);
  }
  return res.status(status).json({ error: message });
};

export const validationError = (res: Response, error: ZodError) => {
  const details = error.issues.map((issue) => ({
    path: issue.path.join('.'),
    message: issue.message,
  }));

  return res.status(400).json({
    error: 'Validación de entrada inválida',
    details,
  });
};
