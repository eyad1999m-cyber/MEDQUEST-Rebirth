-- Covering indexes for foreign keys the Supabase performance advisor lists as unindexed.
-- NOT APPLIED. Tables are tiny today (max 25 rows), so there is no measurable gain yet; this prevents slow
-- cascades/lookups when they grow. Write overhead: one small btree per insert on these low-write tables.
-- Apply after 0024. Rollback: supabase/rollback/0025_fk_indexes.sql.
create index if not exists blocks_blocked on public.blocks (blocked);
create index if not exists cloud_imports_user on public.cloud_imports (user_id);
create index if not exists room_invites_invited_by on public.room_invites (invited_by);
create index if not exists study_rooms_host on public.study_rooms (host);
create index if not exists team_members_invited_by on public.team_members (invited_by);
create index if not exists teams_owner on public.teams (owner);
