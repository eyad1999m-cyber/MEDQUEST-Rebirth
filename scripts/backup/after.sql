-- The only thing MEDQUEST adds outside the public schema (migration 0001).
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();
