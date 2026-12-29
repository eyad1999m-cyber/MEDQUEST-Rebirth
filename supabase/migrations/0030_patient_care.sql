-- The patient in the ward (visits, care days) and the patient archive are saved on the student's account.
-- They sit in their own column because friends never get them: friend_hospitals() returns only `state`.
-- Apply after 0026. Rollback: supabase/rollback/0030_patient_care.sql.
alter table public.hospitals add column care jsonb check (jsonb_typeof(care) = 'object' and pg_column_size(care) <= 60000);
grant update (care) on public.hospitals to authenticated;
