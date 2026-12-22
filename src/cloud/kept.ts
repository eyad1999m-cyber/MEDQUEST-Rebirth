// What a signed-in student needs to open the app without internet: the session and the card already on this device.
import type { Session } from "@supabase/supabase-js";
import type { Card } from "./card";
type Store = Pick<Storage, "length" | "key" | "getItem" | "setItem" | "removeItem">;
const read = (store: Store, key: string) => { try { return JSON.parse(store.getItem(key) ?? "null"); } catch { return null; } };
const write = (store: Store, key: string, value: object) => { try { store.setItem(key, JSON.stringify(value)); } catch { /* storage full: it only means no offline copy */ } };

/** The saved session, also when its token is too old to use. supabase-js removes it on sign-out or when the server refuses it, never for a lost connection. */
export function keptSession(store: Store = localStorage): Session | null {
  for (let i = 0; i < store.length; i++) {
    const k = store.key(i);
    if (k?.startsWith("sb-") && k.endsWith("-auth-token")) { const s = read(store, k); return s?.user?.id && s.refresh_token ? s : null; }
  }
  return null;
}

const cardKey = (user: string) => `medquest.card.kept.v1.${user}`, avatarKey = (user: string) => `medquest.avatar.unsent.v1.${user}`;
export const keepCard = (user: string, card: Card, store: Store = localStorage) => write(store, cardKey(user), card);
/** The last card seen here, with a doctor change that has not reached the account yet. */
export function keptCard(user: string, store: Store = localStorage): Card | null {
  const card = read(store, cardKey(user));
  return card?.full_name ? { ...card, avatar: unsentAvatar(user, store) ?? card.avatar } : null;
}
export const forgetCard = (user: string, store: Store = localStorage) => { store.removeItem(cardKey(user)); store.removeItem(avatarKey(user)); };
export const unsentAvatar = (user: string, store: Store = localStorage): Card["avatar"] | null => read(store, avatarKey(user));
export const holdAvatar = (user: string, avatar: object, store: Store = localStorage) => write(store, avatarKey(user), avatar);
/** Forgets a held doctor once saved, unless a newer change came in meanwhile. */
export function avatarSent(user: string, avatar: object, store: Store = localStorage) {
  if (store.getItem(avatarKey(user)) === JSON.stringify(avatar)) store.removeItem(avatarKey(user));
}
