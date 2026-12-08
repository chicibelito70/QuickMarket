import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  SUPABASE_URL: z.string({ required_error: 'es obligatoria' }).url('debe ser una URL válida'),
  SUPABASE_SERVICE_ROLE_KEY: z.string({ required_error: 'es obligatoria' }).min(1, 'es obligatoria'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).optional(),
  /** Tasa de ITBIS como fracción entre 0 y 1 (0.18 = 18 %). */
  TAX_RATE: z.coerce.number({ invalid_type_error: 'debe ser un número' })
    .min(0, 'debe estar entre 0 y 1').max(1, 'debe estar entre 0 y 1').default(0.18),
  /** Orígenes del frontend permitidos por CORS, separados por coma. Obligatorio en producción. */
  CORS_ORIGINS: z.string().optional(),
  /** Número de proxies delante del servidor (para que el límite de peticiones vea la IP real). */
  TRUST_PROXY: z.coerce.number().int().min(0).max(10).default(0),
}).superRefine((env, ctx) => {
  if (env.NODE_ENV === 'production' && !env.CORS_ORIGINS) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['CORS_ORIGINS'], message: 'es obligatoria en producción' });
  }
});

export type Env = z.infer<typeof envSchema>;

export class EnvValidationError extends Error {
  constructor(public readonly issues: string[]) {
    super(`Configuración inválida:\n${issues.map(i => `  - ${i}`).join('\n')}`);
    this.name = 'EnvValidationError';
  }
}

/**
 * Valida las variables de entorno. Lanza EnvValidationError con la lista de problemas.
 * Los mensajes nombran la variable pero nunca incluyen su valor (pueden ser secretos).
 */
export const parseEnv = (source: NodeJS.ProcessEnv): Env => {
  // Las variables vacías cuentan como no definidas.
  const cleaned = Object.fromEntries(
    Object.entries(source).filter(([, value]) => value !== undefined && value.trim() !== ''),
  );
  const result = envSchema.safeParse(cleaned);
  if (!result.success) {
    const issues = result.error.issues.map(issue => `${issue.path.join('.')} ${issue.message}`);
    throw new EnvValidationError(issues);
  }
  return result.data;
};

let cached: Env | undefined;

/** Devuelve la configuración validada (se valida una sola vez). */
export const getEnv = (): Env => {
  cached ??= parseEnv(process.env);
  return cached;
};
