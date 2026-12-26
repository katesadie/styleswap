/**
 * Two ways to store data behind one small interface:
 * on your own computer, Postgres runs inside this process and saves to a folder;
 * online, set DATABASE_URL and a hosted Postgres is used instead.
 */
import type { PGlite } from '@electric-sql/pglite';
import type { Pool, PoolClient } from 'pg';

export interface Db {
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
  tx<T>(work: (db: Db) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

const SCHEMA = `
create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  username text not null unique,
  display_name text not null,
  password_hash text not null,
  friend_code text not null unique,
  avatar jsonb not null,
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);
create table if not exists sessions (
  token_hash text primary key,
  user_id uuid not null references users on delete cascade,
  expires_at timestamptz not null
);
create table if not exists items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references users on delete cascade,
  name text not null,
  description text not null default '',
  spec jsonb not null,
  wears int not null default 0,
  created_at timestamptz not null default clock_timestamp()
);
create index if not exists items_owner on items (owner_id);
create table if not exists outfits (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references users on delete cascade,
  name text not null,
  tucked boolean not null default false,
  created_at timestamptz not null default clock_timestamp()
);
create table if not exists outfit_items (
  outfit_id uuid not null references outfits on delete cascade,
  item_id uuid not null references items on delete cascade,
  primary key (outfit_id, item_id)
);
create table if not exists friendships (
  requester_id uuid not null references users on delete cascade,
  addressee_id uuid not null references users on delete cascade,
  accepted boolean not null default false,
  primary key (requester_id, addressee_id),
  check (requester_id <> addressee_id)
);
create unique index if not exists one_friendship on friendships (least(requester_id, addressee_id), greatest(requester_id, addressee_id));
create table if not exists borrows (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references items on delete cascade,
  borrower_id uuid not null references users on delete cascade,
  from_day date not null,
  until_day date not null,
  note text not null default '',
  status text not null default 'requested' check (status in ('requested','approved','lent','returned','declined','cancelled')),
  created_at timestamptz not null default clock_timestamp(),
  check (from_day <= until_day)
);
alter table outfits add column if not exists boots_over boolean not null default false;
create table if not exists events (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null references users on delete cascade,
  title text not null,
  day date not null,
  start_time text not null default '',
  place text not null default '',
  dress_code text not null default '',
  created_at timestamptz not null default clock_timestamp()
);
create table if not exists event_guests (
  event_id uuid not null references events on delete cascade,
  user_id uuid not null references users on delete cascade,
  status text not null check (status in ('going','maybe','no')),
  look jsonb,
  primary key (event_id, user_id)
);
create table if not exists photos (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references users on delete cascade,
  event_id uuid references events on delete set null,
  event_title text,
  caption text not null,
  scene text not null,
  day date not null default current_date,
  created_at timestamptz not null default clock_timestamp()
);
create table if not exists photo_people (
  photo_id uuid not null references photos on delete cascade,
  user_id uuid not null references users on delete cascade,
  place int not null,
  avatar jsonb,
  look jsonb,
  primary key (photo_id, user_id)
);
create index if not exists photo_people_user on photo_people (user_id);
`;

type Queryable = Pick<PGlite, 'query'>;
const wrap = (q: Queryable, root?: PGlite): Db => ({
  query: async <T>(sql: string, params: unknown[] = []) => (await q.query<T>(sql, params)).rows,
  tx: (work) => (root ? root.transaction((t) => work(wrap(t as unknown as Queryable))) : work(wrap(q))) as ReturnType<typeof work>,
  close: async () => { await root?.close(); },
});

export async function openDb(folder?: string): Promise<Db> {
  const { PGlite } = await import('@electric-sql/pglite');
  const pg = await PGlite.create(folder);
  await pg.exec(SCHEMA);
  return wrap(pg, pg);
}

const hosted = (q: Pool | PoolClient, pool?: Pool): Db => ({
  query: async <T>(sql: string, params: unknown[] = []) => (await q.query(sql, params)).rows as T[],
  tx: async (work) => {
    if (!pool) return work(hosted(q));
    const c = await pool.connect();
    try {
      await c.query('begin');
      const out = await work(hosted(c));
      await c.query('commit');
      return out;
    } catch (e) { await c.query('rollback').catch(() => {}); throw e; } finally { c.release(); }
  },
  close: async () => { await pool?.end(); },
});

export async function openHostedDb(connectionString: string, max = 5): Promise<Db> {
  const { default: pg } = await import('pg');
  const pool = new pg.Pool({ connectionString, max });
  // Free databases sleep and drop idle connections; the pool reconnects by itself.
  pool.on('error', (e) => console.warn('Database connection dropped:', e.message));
  await pool.query(SCHEMA);
  return hosted(pool, pool);
}
