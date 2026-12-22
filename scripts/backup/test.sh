#!/usr/bin/env bash
# Round trip: all migrations -> backup.ps1 -> restore.ps1 -> same schema, rights and rows.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd); repo=$(cd "$here/../.." && pwd)
work=$(mktemp -d); chmod 755 "$work"; bin=$(ls -d /usr/lib/postgresql/*/bin | sort -V | tail -1); port=55432
run() { if [ "$(id -u)" = 0 ]; then su postgres -c "$*"; else eval "$*"; fi; }
[ "$(id -u)" = 0 ] && chown postgres "$work"
trap 'run "$bin/pg_ctl -D $work/data -m immediate stop" >/dev/null 2>&1 || true; rm -rf "$work"' EXIT
run "$bin/initdb -D $work/data -A trust -U postgres" >/dev/null
run "$bin/pg_ctl -D $work/data -o '-p $port -k $work' -l $work/log start" >/dev/null
export PGHOST=127.0.0.1 PGPORT=$port PGUSER=postgres
q() { psql -X -q -v ON_ERROR_STOP=1 "$@"; }
q -d postgres -c "create role anon; create role authenticated; create role service_role;"
for db in source target; do
  q -d postgres -c "create database $db"
  q -d $db <<'SQL'
create schema auth;
create table auth.users (id uuid primary key, email text, encrypted_password text);
create table auth.identities (id uuid primary key default gen_random_uuid(), user_id uuid references auth.users, provider text);
create function auth.uid() returns uuid language sql stable as $$ select (nullif(current_setting('request.jwt.claims', true), '')::json->>'sub')::uuid $$;
grant usage on schema auth, public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
SQL
done
for f in "$repo"/supabase/migrations/*.sql; do q -d source -f "$f" >/dev/null; done
q -d source -c "insert into auth.users values (gen_random_uuid(), 'a@example.test', 'hash-a'), (gen_random_uuid(), 'طالب@example.test', 'hash-b')"
q -d source -c "insert into auth.identities (user_id, provider) select id, 'email' from auth.users"
q -d source -c "update public.profiles set last_active = now()"

pwsh -NoProfile -Command "
  function Read-Host([string]\$p, [switch]\$AsSecureString) {
    if (\$AsSecureString) { return (ConvertTo-SecureString 'x' -AsPlainText -Force) }
    'postgresql://postgres:[YOUR-PASSWORD]@127.0.0.1:$port/' + \$env:DB
  }
  \$env:DB = 'source'; & '$here/backup.ps1' -Out '$work/out'
  \$env:DB = 'target'; & '$here/restore.ps1' (Get-ChildItem '$work/out' -Directory)[0].FullName
"
# Postgres re-brackets CHECK expressions on reload, so compare those without brackets.
snap() { pg_dump --no-owner -d "$1" --schema=public --schema=auth | grep -vE '^\\(un)?restrict' | sed '/CHECK/s/[()]//g'; }
diff <(snap source) <(snap target)
echo "backup round trip passed"
