-- Chairs: a student can wear a bought chair (chair-<id>) in any room, so the items list may hold 4 entries
-- (study item, lamp, pet, chair) and the allowed names grow by the 4 chairs. shortcut: ownership is still device-side, like desk items.
alter table public.room_members drop constraint if exists room_members_items_check;
alter table public.room_members add constraint room_members_items_check check (cardinality(items) <= 4 and items <@ array[
  'laptop-basic','tablet-basic','books-basic','lamp-basic','laptop-premium','tablet-premium','books-premium','lamp-premium',
  'pet-chick','pet-slime','pet-whitecat','pet-heart','pet-jellyfish','pet-orangecat','pet-dog','pet-owl',
  'chair-night','chair-cafe','chair-rooftop','chair-lab']);
