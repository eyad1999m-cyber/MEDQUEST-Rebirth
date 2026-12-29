update public.room_members set items = array(select i from unnest(items) i where i not like 'chair-%');
alter table public.room_members drop constraint if exists room_members_items_check;
alter table public.room_members add constraint room_members_items_check check (cardinality(items) <= 3 and items <@ array[
  'laptop-basic','tablet-basic','books-basic','lamp-basic','laptop-premium','tablet-premium','books-premium','lamp-premium',
  'pet-chick','pet-slime','pet-whitecat','pet-heart','pet-jellyfish','pet-orangecat','pet-dog','pet-owl']);
