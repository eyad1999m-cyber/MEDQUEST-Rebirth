-- Fixes 0022: caps now scale with the days since the last saved day (a student offline for a week may
-- gain a week of progress), capped at 30 days of allowance; the level cap is dropped (level is not
-- a trusted number anyway and the 1-100 curve can jump). Rollback: supabase/rollback/0023_daily_gain_caps_by_gap.sql
create or replace function public.cap_daily_gain() returns trigger
language plpgsql security definer set search_path = '' as $$
declare p public.player_daily%rowtype; d integer;
begin
  if exists (select 1 from public.profiles where id = new.user_id and is_admin) then return new; end if;
  select * into p from public.player_daily x where x.user_id = new.user_id and x.day < new.day order by x.day desc limit 1;
  if p.user_id is not null then
    d := greatest(1, least(30, new.day - p.day));
    new.xp := least(new.xp, p.xp + 5000 * d);
    new.study_minutes := least(new.study_minutes, p.study_minutes + 1440 * d);
    new.questions := least(new.questions, p.questions + 2000 * d);
    new.bosses := least(new.bosses, p.bosses + 200 * d);
  end if;
  new.correct := least(new.correct, new.questions);
  return new;
end $$;
