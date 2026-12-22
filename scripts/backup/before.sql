-- A new Supabase grants everything on new objects to the API roles. Switch that off while loading,
-- so the rights in the backup are the only ones; the backup's own last lines switch it back on.
alter default privileges in schema public revoke all on tables from anon, authenticated, service_role;
alter default privileges in schema public revoke all on sequences from anon, authenticated, service_role;
alter default privileges in schema public revoke all on functions from anon, authenticated, service_role;
