/**
 * Postgres, running inside this process and saved to a folder. The rest of the
 * server only sees `Db`, so a hosted Postgres can replace it later.
 */
import { PGlite } from '@electric-sql/pglite';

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
`;

type Queryable = Pick<PGlite, 'query'>;
const wrap = (q: Queryable, root?: PGlite): Db => ({
  query: async <T>(sql: string, params: unknown[] = []) => (await q.query<T>(sql, params)).rows,
  tx: (work) => (root ? root.transaction((t) => work(wrap(t as unknown as Queryable))) : work(wrap(q))) as ReturnType<typeof work>,
  close: async () => { await root?.close(); },
});

export async function openDb(folder?: string): Promise<Db> {
  const pg = await PGlite.create(folder);
  await pg.exec(SCHEMA);
  return wrap(pg, pg);
}
