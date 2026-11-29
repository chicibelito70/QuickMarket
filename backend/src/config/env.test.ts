import { describe, it, expect } from 'vitest';
import { EnvValidationError, parseEnv } from './env';

const valid = {
  SUPABASE_URL: 'https://abc.supabase.co',
  SUPABASE_SERVICE_ROLE_KEY: 'super-secret-key',
};

const issuesOf = (source: NodeJS.ProcessEnv): string[] => {
  try {
    parseEnv(source);
  } catch (err) {
    if (err instanceof EnvValidationError) return err.issues;
    throw err;
  }
  throw new Error('parseEnv debía fallar');
};

describe('parseEnv', () => {
  it('acepta una configuración válida y aplica valores por defecto', () => {
    const env = parseEnv(valid);
    expect(env).toMatchObject({ ...valid, PORT: 3000, NODE_ENV: 'development' });
  });

  it('convierte PORT a número', () => {
    expect(parseEnv({ ...valid, PORT: '8080' }).PORT).toBe(8080);
  });

  it('falla si faltan las variables de Supabase y las nombra', () => {
    const issues = issuesOf({});
    expect(issues.some(i => i.startsWith('SUPABASE_URL'))).toBe(true);
    expect(issues.some(i => i.startsWith('SUPABASE_SERVICE_ROLE_KEY'))).toBe(true);
  });

  it('trata las variables vacías como faltantes', () => {
    const issues = issuesOf({ ...valid, SUPABASE_SERVICE_ROLE_KEY: '   ' });
    expect(issues).toEqual([expect.stringMatching(/^SUPABASE_SERVICE_ROLE_KEY/)]);
  });

  it('rechaza una URL o un puerto inválidos', () => {
    expect(issuesOf({ ...valid, SUPABASE_URL: 'no-es-url' })[0]).toMatch(/^SUPABASE_URL/);
    expect(issuesOf({ ...valid, PORT: 'abc' })[0]).toMatch(/^PORT/);
    expect(issuesOf({ ...valid, PORT: '70000' })[0]).toMatch(/^PORT/);
  });

  it('no incluye el valor de los secretos en el mensaje', () => {
    try {
      parseEnv({ ...valid, SUPABASE_URL: 'super-secret-key-mal-puesta' });
    } catch (err) {
      expect((err as Error).message).not.toContain('super-secret-key');
      return;
    }
    throw new Error('parseEnv debía fallar');
  });
});
