import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';

export const SUPABASE_DIR = resolve(__dirname, '../../../supabase');
export const MIGRATIONS_DIR = join(SUPABASE_DIR, 'migrations');

/** Migraciones en orden de nombre (el prefijo es la fecha). */
export const migrationFiles = (): string[] =>
  readdirSync(MIGRATIONS_DIR).filter(f => f.endsWith('.sql')).sort();

const readSql = (path: string) => readFileSync(path, 'utf8');

/**
 * Lo mínimo de Supabase que necesitan las migraciones: roles, `auth.users`,
 * `auth.uid()` (lee el claim `sub` igual que Supabase) y la publicación de Realtime.
 */
const SUPABASE_STUB = `
  CREATE ROLE anon NOLOGIN;
  CREATE ROLE authenticated NOLOGIN;
  CREATE ROLE service_role NOLOGIN BYPASSRLS;
  -- Como en Supabase: los roles de la API reciben permisos sobre las tablas de public
  -- y RLS decide qué filas ven.
  ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role;
  ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO anon, authenticated, service_role;
  CREATE SCHEMA auth;
  CREATE TABLE auth.users (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    email text,
    raw_user_meta_data jsonb DEFAULT '{}'::jsonb
  );
  CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
    SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
  $$;
  CREATE PUBLICATION supabase_realtime;
  CREATE SCHEMA extensions;
  GRANT USAGE ON SCHEMA public, auth TO anon, authenticated, service_role;
  GRANT EXECUTE ON FUNCTION auth.uid() TO anon, authenticated;
`;

/** Base nueva con el stub de Supabase y, opcionalmente, migraciones y seed aplicados. */
export const createDb = async (opts: { migrations?: string[] | 'all'; seed?: boolean } = {}) => {
  // pg_trgm viene incluido en Supabase; en PGlite se carga como extensión.
  const db = new PGlite({ extensions: { pg_trgm } });
  await db.exec(SUPABASE_STUB);

  const files = opts.migrations === undefined || opts.migrations === 'all' ? migrationFiles() : opts.migrations;
  for (const file of files) await applyMigration(db, file);
  if (opts.seed) await applySeed(db);
  return db;
};

export const applyMigration = (db: PGlite, file: string) => db.exec(readSql(join(MIGRATIONS_DIR, file)));
export const applySeed = (db: PGlite) => db.exec(readSql(join(SUPABASE_DIR, 'seed.sql')));

/** Crea un usuario en auth.users; el trigger crea su perfil como cajero. */
export const createUser = async (db: PGlite, email: string, role: 'admin' | 'supervisor' | 'cashier' = 'cashier') => {
  const { rows } = await db.query<{ id: string }>(
    'INSERT INTO auth.users (email, raw_user_meta_data) VALUES ($1, $2) RETURNING id',
    [email, { full_name: email.split('@')[0] }],
  );
  const id = rows[0].id;
  if (role !== 'cashier') await db.query('UPDATE public.profiles SET role = $1 WHERE id = $2', [role, id]);
  return id;
};

export const columnsOf = async (db: PGlite, table: string): Promise<string[]> => {
  const { rows } = await db.query<{ column_name: string }>(
    `SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = $1`,
    [table],
  );
  return rows.map(r => r.column_name);
};

/**
 * Ejecuta `fn` con el rol y el usuario indicados (como lo haría PostgREST con un JWT)
 * y luego vuelve al superusuario.
 */
export const asRole = async <T>(
  db: PGlite,
  role: 'anon' | 'authenticated' | 'service_role',
  userId: string | null,
  fn: () => Promise<T>,
): Promise<T> => {
  await db.query(`SELECT set_config('request.jwt.claim.sub', $1, false)`, [userId ?? '']);
  await db.exec(`SET ROLE ${role}`);
  try {
    return await fn();
  } finally {
    await db.exec('RESET ROLE');
    await db.query(`SELECT set_config('request.jwt.claim.sub', '', false)`);
  }
};

/** Mensaje y SQLSTATE del error de una consulta que debe fallar. */
export const pgError = async (promise: Promise<unknown>): Promise<{ code?: string; message: string }> => {
  try {
    await promise;
  } catch (err) {
    const e = err as { code?: string; message: string };
    return { code: e.code, message: e.message };
  }
  throw new Error('La consulta debía fallar');
};
