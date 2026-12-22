// News about friends, worked out on this device by comparing each check with the one before:
// who passed whom in a challenge or a team, how a challenge ended, and one team line a day.
export type News = {
  id: string; at: number; kind: "passed-me" | "passed-them" | "won" | "lost" | "draw" | "team";
  /** The friend it is about; for "team": the one just ahead ("" when first). */
  who: string;
  /** Set for team news. */
  team?: string;
  by: number; metric: "xp" | "study"; rank?: number; of?: number;
};
/** leads: 1 = I am ahead, -1 = they are, 0 = no lead yet, 2 = finished and told. */
export type Social = { leads: Record<string, number>; week: string; told: Record<string, string>; news: News[] };
export type Duel = { id: string; metric: "xp" | "study"; state: string; other_name: string; mine: number; theirs: number };
export type Member = { id: string; full_name: string; me: boolean; xp: number };

const KEEP = 7 * 86_400_000;
const socialKey = (user: string) => "medquest.social.v1." + user;
export function readSocial(storage: Pick<Storage, "getItem">, user: string): Social {
  try {
    const s = JSON.parse(storage.getItem(socialKey(user)) ?? "null");
    if (s && typeof s.leads === "object" && typeof s.told === "object" && Array.isArray(s.news)) return { leads: s.leads ?? {}, told: s.told ?? {}, week: String(s.week ?? ""), news: s.news };
  } catch { /* damaged: start again */ }
  return { leads: {}, week: "", told: {}, news: [] };
}
export function writeSocial(storage: Pick<Storage, "setItem">, user: string, s: Social) { try { storage.setItem(socialKey(user), JSON.stringify(s)); } catch { /* storage full */ } }

const without = (o: Record<string, number>, prefix: string, keep: Set<string>) => Object.fromEntries(Object.entries(o).filter(([k]) => !k.startsWith(prefix) || keep.has(k)));
const add = (s: Social, fresh: News[], now: number): News[] => [...fresh, ...s.news.filter((n) => now - n.at < KEEP)].slice(0, 20);
// The lead now against the last known one. A tie keeps the old lead, and a first lead is not news.
function turn(leads: Record<string, number>, key: string, mine: number, theirs: number): "passed-me" | "passed-them" | null {
  const was = leads[key] ?? 0, is = Math.sign(mine - theirs) || was;
  leads[key] = is;
  return was && is !== was ? (is > 0 ? "passed-them" : "passed-me") : null;
}

export function duelNews(s: Social, list: Duel[], now: number): Social {
  const leads = without(s.leads, "d:", new Set(list.map((c) => "d:" + c.id))), fresh: News[] = [];
  for (const c of list) {
    const key = "d:" + c.id, base = { id: `${key}:${now}`, at: now, who: c.other_name, by: Math.abs(c.mine - c.theirs), metric: c.metric };
    if (c.state === "active") { const kind = turn(leads, key, c.mine, c.theirs); if (kind) fresh.push({ ...base, kind }); }
    else if (c.state === "finished") {
      // One that was already over before this device ever saw it running is old news.
      if (key in leads && leads[key] !== 2) fresh.push({ ...base, kind: c.mine > c.theirs ? "won" : c.mine < c.theirs ? "lost" : "draw" });
      leads[key] = 2;
    }
  }
  return { ...s, leads, news: add(s, fresh, now) };
}

/** week and day are keys: a new week starts every team from zero, and each day brings one line per team. */
export function teamNews(s: Social, teams: { id: string; name: string; rows: Member[] }[], week: string, day: string, now: number): Social {
  const leads = without(s.leads, "t:", s.week === week ? new Set(teams.flatMap((t) => t.rows.map((r) => `t:${t.id}:${r.id}`))) : new Set()), fresh: News[] = [], told: Record<string, string> = {};
  for (const t of teams) {
    const me = t.rows.find((r) => r.me), others = t.rows.filter((r) => !r.me);
    if (!me || !others.length) continue;
    for (const o of others) {
      const key = `t:${t.id}:${o.id}`, kind = turn(leads, key, me.xp, o.xp);
      if (kind) fresh.push({ id: `${key}:${now}`, at: now, kind, who: o.full_name, team: t.name, by: Math.abs(me.xp - o.xp), metric: "xp" });
    }
    told[t.id] = day;
    if (s.told[t.id] !== day) {
      const ahead = others.filter((o) => o.xp > me.xp).sort((a, b) => a.xp - b.xp);
      fresh.push({ id: `t:${t.id}:${day}`, at: now, kind: "team", who: ahead[0]?.full_name ?? "", team: t.name, by: ahead[0] ? ahead[0].xp - me.xp : 0, metric: "xp", rank: ahead.length + 1, of: t.rows.length });
    }
  }
  return { leads, week, told, news: add(s, fresh, now) };
}

export type RankNews = { rank: number; gap: number; who: string };
/** Where I stand on the global board and what is left to reach the next student; null when I am not ranked. */
export function rankNews(rows: { full_name: string; value: number; rank: number; me: boolean }[]): RankNews | null {
  const me = rows.find((r) => r.me);
  if (!me || me.rank < 1) return null;
  const above = rows.filter((r) => r.rank > 0 && r.rank < me.rank).sort((a, b) => b.rank - a.rank)[0];
  return { rank: me.rank, gap: above ? above.value - me.value : 0, who: above?.full_name ?? "" };
}
