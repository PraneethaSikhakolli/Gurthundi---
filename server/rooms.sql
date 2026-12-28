-- Replace ROOM_KEY_DIGEST with the SHA-256 hex digest of ROOM_SERVER_KEY.
create table public.reading_rooms (
  code text primary key check (code ~ '^[A-F0-9]{12}$'),
  members jsonb not null check (jsonb_typeof(members) = 'array' and jsonb_array_length(members) <= 8),
  revision integer not null default 0,
  expires_at timestamptz not null default (now() + interval '24 hours')
);
alter table public.reading_rooms enable row level security;
revoke all on public.reading_rooms from public, anon, authenticated;
grant select, insert, update, delete on public.reading_rooms to anon;
create policy server_only on public.reading_rooms for all to anon
using (
  expires_at > now() and
  (select encode(sha256(convert_to((select current_setting('request.headers', true))::json ->> 'x-room-key','UTF8')), 'hex')) = 'ROOM_KEY_DIGEST'
)
with check (
  expires_at > now() and
  (select encode(sha256(convert_to((select current_setting('request.headers', true))::json ->> 'x-room-key','UTF8')), 'hex')) = 'ROOM_KEY_DIGEST'
);
create extension if not exists pg_cron;
select cron.schedule('expire-gurthundi-rooms','15 * * * *',
  $$delete from public.reading_rooms where expires_at <= now()$$);
