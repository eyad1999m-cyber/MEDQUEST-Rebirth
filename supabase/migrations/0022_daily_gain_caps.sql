-- MEDQUEST security: the browser reports its own numbers, so cap how much one day can add. A cheated
-- jump is clamped to a believable maximum instead of failing the save (honest sync keeps working).
-- Caps per day: xp 5000, study 1440 minutes (a full day), questions 2000, correct follows questions, bosses 200.
-- shortcut: raise the numbers if real students pass them; the real fix is a server wallet. Apply after 0015. Rollback: supabase/rollback/0022_daily_gain_caps.sql. NOT applied.
create function public.cap_daily_gain() returns trigger
language plpgsql security definer set search_path = '' as $$
declare p public.player_daily%rowtype;
begin
  -- Admin accounts (test tools such as Fill test account) are not capped.
  if exists (select 1 from public.profiles where id = new.user_id and is_admin) then return new; end if;
  select * into p from public.player_daily d where d.user_id = new.user_id and d.day < new.day order by d.day desc limit 1;
  if p.user_id is not null then
    new.xp := least(new.xp, p.xp + 5000);
    new.study_minutes := least(new.study_minutes, p.study_minutes + 1440);
    new.questions := least(new.questions, p.questions + 2000);
    new.bosses := least(new.bosses, p.bosses + 200);
    new.level := least(new.level, p.level + 5);
  end if;
  new.correct := least(new.correct, new.questions);
  return new;
end $$;
revoke execute on function public.cap_daily_gain() from public, anon, authenticated;
-- Runs before the activity trigger (alphabetical order: cap_ < player_daily_).
create trigger cap_daily_gain before insert or update on public.player_daily
  for each row execute function public.cap_daily_gain();
