-- Back to 0022's function body.
create or replace function public.cap_daily_gain() returns trigger
language plpgsql security definer set search_path = '' as $$
declare p public.player_daily%rowtype;
begin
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
