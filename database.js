import pg from 'pg';

export async function openDatabase() {
  if (process.env.DATABASE_URL) return new pg.Pool({ connectionString: process.env.DATABASE_URL });
  if (process.env.NODE_ENV === 'production') throw new Error('DATABASE_URL is required in production.');
  const { PGlite } = await import('@electric-sql/pglite');
  return new PGlite(process.env.LOCAL_DATABASE_PATH || './.workshop-db');
}

export async function migrate(db) {
  for (const statement of [
    `CREATE TABLE IF NOT EXISTS accounts (
      id UUID PRIMARY KEY,
      name TEXT NOT NULL,
      username TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('worker', 'supervisor'))
    )`,
    `CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
      expires_at TIMESTAMPTZ NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS attempts (
      id UUID PRIMARY KEY,
      worker_id UUID NOT NULL REFERENCES accounts(id),
      result JSONB NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )`,
    'CREATE INDEX IF NOT EXISTS attempts_worker_date ON attempts(worker_id, created_at DESC)',
    `CREATE TABLE IF NOT EXISTS practical_reviews (
      worker_id UUID NOT NULL REFERENCES accounts(id),
      module TEXT NOT NULL,
      reviewer_id UUID NOT NULL REFERENCES accounts(id),
      notes TEXT NOT NULL,
      reviewed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      PRIMARY KEY (worker_id, module)
    )`,
  ]) await db.query(statement);
}
