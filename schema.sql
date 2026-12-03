-- Productivity Wrapped schema. Run once: psql "$DATABASE_URL" -f schema.sql
create table if not exists wraps(id text primary key, session text not null, handles jsonb not null, tz text not null,
  stats jsonb, score int, claimed boolean not null default false, public boolean not null default false,
  created_at timestamptz default now(), expires_at timestamptz);
create table if not exists claims(source text, handle text, code text not null, wrap_id text references wraps on delete cascade,
  verified_at timestamptz, primary key(source, handle, wrap_id));
create table if not exists twin_pool(wrap_id text primary key references wraps on delete cascade, vector jsonb not null, joined_at timestamptz default now());
create table if not exists source_cache(key text primary key, payload jsonb not null, fetched_at timestamptz default now());
create table if not exists blocked(source text, handle text, primary key(source, handle));

-- Additions beyond the spec's list (see README):
-- per-IP rate limiting that works across serverless instances
create table if not exists rate_limits(key text primary key, window_start timestamptz not null, count int not null);
-- one-time codes for /remove (no wrap needed)
create table if not exists removals(source text, handle text, code text not null, created_at timestamptz not null default now(),
  primary key(source, handle));

create index if not exists wraps_expires_idx on wraps(expires_at) where claimed = false;
create index if not exists wraps_session_idx on wraps(session);
