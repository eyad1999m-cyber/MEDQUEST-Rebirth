// Keeps the student's writing, pictures and progress on their account. Books and recordings stay on the device.
import { allAnnotations, deleteAnnotation, listFiles, putAnnotation } from "../tutor/readerStore";
import type { Annotation } from "../tutor/annotations";
import { CARDS_EVENT, readCards, readDeckNames, writeCards, writeDeckNames, type Card } from "../practice/cards";
import { reminderKey, REMINDER_EVENT } from "../practice/reminders";
import { REMIND_EVENT, remindKey } from "../notify/plan";
import { readBank, writeBank, type Question } from "../practice/bank";
import { readAnswers, readLog, readMisses } from "../stats";
import { FOREIGN, foreign, OTHERS, SOON } from "../others";
import { ownXP, quiet, readWallet as fullWallet } from "../wallet";
import { celebrated } from "../levels";
import { listSaved } from "../infographics/store";
import { readPlans, writePlans, type Plan } from "../planner/plan";
import { readSamples, readUsed, type Sample } from "../focus/samples";
import { readRec, writeRec } from "../achievements/engine";
import { readRecord, writeRecord } from "../battle/achievements";
import { mergeMax } from "../achievements/merge";
import { readCosmetics } from "../shop/cosmetics";
import { QURAN_EVENT, QURAN_KEY } from "../quran/plan";
import { supabase } from "./client";
import { SESSION_DONE } from "./requests";
import { packed, unpacked, upload } from "./pics";
import { resetApplied } from "./progressReset";
import { dropInfo, freeInfo, sentInfo, takeInfo, unsentInfo, uploadInfo, type SentInfo } from "./infographics";
import { joinMark, joinPlan, MARKS, markToSend } from "./marks";
import { bookKey, incoming, keyOf, outgoing, print, type Base, type Row } from "./syncCore";
import { GONE, readGone } from "./syncGone";

export const SYNC_EVENT = "medquest.sync.changed";
const OWNER = "medquest.sync.owner.v1", BASE = "medquest.sync.base.v1", CURSOR = "medquest.sync.cursor.v1", STATE = "medquest.sync.state.v1";
export type SyncState = { at: number; error: "" | "failed" | "full" | "other" };
/** Who this device's progress belongs to (the account that first synced here), or null. */
export const deviceOwner = () => localStorage.getItem(OWNER);
export const syncState = (): SyncState => { try { return { at: 0, error: "", ...JSON.parse(localStorage.getItem(STATE) ?? "{}") }; } catch { return { at: 0, error: "" }; } };
const say = (s: SyncState) => { localStorage.setItem(STATE, JSON.stringify(s)); dispatchEvent(new Event(SYNC_EVENT)); };

const WALLET = "medquest.rewards.v1", MISSES = "medquest.revenge.v1", COSMETICS = "medquest.cosmetics.v1";
const SAMPLE = "medquest.focus.sample.v1.", USED = "medquest.focus.used.v1", DEVICE = "medquest.sync.device.v1";
// When to remind the student, and the owner's Quran progress. The permission itself belongs to each device.
// The reader's pens, colours and translator choices travel as one row (written by Reader.tsx).
const LOOK = "medquest.reader.look.v1";
function wear(value: string) {
  const look = JSON.parse(value), put = (k: string, v: unknown) => v !== undefined && localStorage.setItem(k, JSON.stringify(v));
  const mine = JSON.parse(localStorage.getItem("medquest.reader.pen.v1") ?? "{}"); // whether there is a stylus stays this device's own
  put("medquest.reader.pen.v1", { v: 2, ...look.pen, ...(mine.seen !== undefined && { seen: mine.seen }), ...(mine.finger !== undefined && { finger: mine.finger }) });
  put("medquest.reader.translate.v1", look.tr); put("medquest.reader.colours.v1", look.tints); put("medquest.reader.favourites.v1", look.favs);
}
const SETTINGS: Record<string, string> = { [LOOK]: "medquest.reader.look", "medquest.infographic.look.v1": "medquest.infographic.look", [remindKey]: REMIND_EVENT, [reminderKey]: REMINDER_EVENT, [QURAN_KEY]: QURAN_EVENT, "medquest.gift.campus.v1": "medquest:missions", "medquest.gift.campus.seen.v1": "medquest:missions" }; // storage key -> the event that says it changed
function deviceId() {
  const id = localStorage.getItem(DEVICE) ?? crypto.randomUUID();
  localStorage.setItem(DEVICE, id);
  return id;
}
/** Read as it is stored: rewriting it must not touch XP or coins. */
const readWallet = (): { solved?: string[] } => { try { const w = JSON.parse(localStorage.getItem(WALLET) ?? "null"); return w && typeof w === "object" ? w : {}; } catch { return {}; } };

/** The things of this device, in the shape they are sent. */
async function read() {
  const notes = await allAnnotations(), infos = await listSaved(), cards = readCards(localStorage), local = new Map<string, unknown>();
  for (const c of cards) { const { frontImage, backImage, ...text } = c; if (text.front && text.back) local.set(keyOf("card", c.id), text); }
  for (const d of readDeckNames(localStorage)) local.set(keyOf("deck", d), { name: d });
  for (const a of notes) {
    const sent = packed(a);
    if (sent) local.set(keyOf("note", a.id), { ...sent, fileId: bookKey(a.fileId) });
  }
  for (const q of readBank(localStorage)) local.set(keyOf("question", q.id), q);
  for (const id of readWallet().solved ?? []) local.set(keyOf("solved", id), { id });
  for (const id of readMisses(localStorage)) local.set(keyOf("miss", id), { id });
  for (const s of readSamples(localStorage)) local.set(keyOf("session", s.id), s);
  for (const [id, u] of Object.entries(readUsed(localStorage))) local.set(keyOf("used", id), { id, ...u });
  for (const id of readCosmetics(localStorage).owned) local.set(keyOf("owned", id), { id });
  for (const p of readPlans(localStorage)) local.set(keyOf("plan", p.id), { ...p, topics: p.topics.map(t => t.fileId ? { ...t, fileId: bookKey(t.fileId) } : t) });
  for (const k of Object.keys(SETTINGS)) { const value = localStorage.getItem(k); if (value !== null) local.set(keyOf("setting", k), { value }); }
  for (const k of Object.keys(MARKS)) { const value = markToSend(k, localStorage.getItem(k)); if (value !== null) local.set(keyOf("setting", k), { value }); }
  for (const x of infos) local.set(keyOf("infographic", x.id), sentInfo(x));
  local.set(keyOf("ach", "record"), { ach: readRec(localStorage), battle: readRecord(localStorage) }); // claimed stars and counts: one row, merged by the larger number
  const { total, correct } = readAnswers(localStorage), counted = { xp: ownXP(localStorage), total, correct, days: readLog(localStorage) };
  if (counted.xp || total) local.set(keyOf("total", deviceId()), counted); // one row per device: they are added up, never overwritten
  return { local, notes, cards, infos };
}

async function apply(user: string, take: Row[], have: Awaited<ReturnType<typeof read>>) {
  const files = await listFiles(), here = (id: string) => files.find(f => bookKey(f.id) === bookKey(id))?.id ?? id;
  let cards = have.cards, names = readDeckNames(localStorage), decks = false, cardsChanged = false;
  let bank = readBank(localStorage), bankChanged = false, misses = readMisses(localStorage), missed = false;
  const solved = new Set(readWallet().solved ?? []), before = solved.size;
  const used = readUsed(localStorage), away = new Set(foreign(localStorage)), owned = new Set(readCosmetics(localStorage).owned);
  const rest = JSON.parse(localStorage.getItem(OTHERS) ?? "{}"), had = owned.size;
  let plans = readPlans(localStorage), plansChanged = false;
  for (const r of take) {
    if (r.kind === "session") {
      const s = r.data as Sample;
      if (r.deleted || s?.id !== r.id) continue;
      if (localStorage.getItem(SAMPLE + r.id) === null) away.add(r.id); // marked first: it must never earn coins here
      localStorage.setItem(FOREIGN, JSON.stringify([...away]));
      localStorage.setItem(SAMPLE + r.id, JSON.stringify(s)); // no XP paid: it comes with the other device's total
    } else if (r.kind === "plan") {
      plansChanged = true;
      const p = r.data as Plan, at = plans.findIndex(x => x.id === r.id);
      if (r.deleted) plans = plans.filter(x => x.id !== r.id);
      else if (p?.id === r.id && Array.isArray(p.topics)) {
        const next = { ...p, topics: p.topics.map(t => t.fileId ? { ...t, fileId: here(t.fileId) } : t) };
        plans = at < 0 ? [...plans, next] : plans.map((x, i) => i === at ? next : x);
      }
    } else if (r.kind === "used") {
      const u = r.data as { at: number; patient: string };
      if (!r.deleted) used[r.id] = { at: u.at, patient: u.patient };
    } else if (r.kind === "owned") {
      if (!r.deleted) owned.add(r.id);
    } else if (r.kind === "total") {
      if (!r.deleted && r.id !== deviceId()) rest[r.id] = r.data;
    } else if (r.kind === "setting") {
      const value = (r.data as { value?: unknown } | null)?.value;
      if (!r.deleted && Object.hasOwn(MARKS, r.id) && typeof value === "string") {
        const joined = joinMark(r.id, localStorage.getItem(r.id), value);
        if (joined !== null) localStorage.setItem(r.id, joined);
        dispatchEvent(new Event(MARKS[r.id].event));
        continue;
      }
      if (r.deleted || !Object.hasOwn(SETTINGS, r.id) || typeof value !== "string") continue; // only these keys: a row must not write anything else here
      localStorage.setItem(r.id, value);
      if (r.id === LOOK) wear(value);
      dispatchEvent(new Event(SETTINGS[r.id]));
    } else if (r.kind === "infographic") {
      if (r.deleted) await dropInfo(r.id); else await takeInfo(user, r.data as SentInfo, here);
    } else if (r.kind === "note") {
      if (r.deleted) await deleteAnnotation(r.id);
      else { const a = r.data as Annotation; if (a?.id === r.id && typeof a.fileId === "string") await putAnnotation({ ...await unpacked(user, a, have.notes), fileId: here(a.fileId) }); }
    } else if (r.kind === "card") {
      cardsChanged = true;
      const old = cards.find(c => c.id === r.id);
      cards = cards.filter(c => c.id !== r.id);
      if (!r.deleted) cards.push({ ...(old?.frontImage && { frontImage: old.frontImage }), ...(old?.backImage && { backImage: old.backImage }), ...(r.data as Card) });
    } else if (r.kind === "question") {
      bankChanged = true;
      bank = bank.filter(q => q.id !== r.id);
      if (!r.deleted) bank.push(r.data as Question);
    } else if (r.kind === "solved") {
      if (!r.deleted) solved.add(r.id);
    } else if (r.kind === "miss") {
      missed = true;
      misses = misses.filter(m => m !== r.id);
      if (!r.deleted) misses.push(r.id);
    } else if (r.kind === "deck") {
      decks = true;
      names = names.filter(n => n !== r.id);
      if (!r.deleted) names.push(r.id);
    }
  }
  if (plansChanged && !writePlans(plans, localStorage)) throw new Error("full device");
  if (take.some(r => r.kind === "used")) localStorage.setItem(USED, JSON.stringify(used));
  if (take.some(r => r.kind === "total")) {
    localStorage.setItem(OTHERS, JSON.stringify(rest));
    celebrated(localStorage, fullWallet(localStorage).xp); // no second "level up" for what was earned on another device
    quiet.until = Date.now() + 1500;
  }
  if (owned.size !== had) {
    const worn = (() => { try { return JSON.parse(localStorage.getItem(COSMETICS) ?? "null"); } catch { return null; } })();
    localStorage.setItem(COSMETICS, JSON.stringify({ ...worn, owned: [...owned] }));
  }
  if (cardsChanged && !writeCards(localStorage, cards)) throw new Error("full device");
  if (decks && !writeDeckNames(localStorage, names)) throw new Error("full device");
  if (bankChanged && !writeBank(localStorage, bank)) throw new Error("full device");
  if (missed) localStorage.setItem(MISSES, JSON.stringify(misses));
  // shortcut: coins already paid for a question are counted per device (accountCoins.ts); this only stops a second payment here.
  if (solved.size !== before) localStorage.setItem(WALLET, JSON.stringify({ xp: 0, coins: 0, boostUntil: 0, pills: 0, drinks: {}, drink: null, ...readWallet(), solved: [...solved] }));
}

/** Things changed on two devices that can be put together; for anything else the change made here stays. */
const join = (r: Row, here: unknown) => r.kind === "plan" ? joinPlan(here, r.data) : r.kind === "setting" && Object.hasOwn(MARKS, r.id) ? r.data /* apply() joins it */ : undefined;
/** An infographic whose picture is not on the account waits here. */
const ready = (r: Row) => r.deleted || r.kind !== "infographic" || !!(r.data as SentInfo).v;

let running = false, last = 0;
/** pull: also ask the account for what other devices did. Without it nothing is sent over the network unless something changed here. */
export async function sync(pull = true) {
  if (!supabase || running || !navigator.onLine) return;
  running = true;
  try {
    const user = (await supabase.auth.getSession()).data.session?.user.id;
    if (!user) return;
    // Someone else's things are on this device: they are not copied into this account.
    const owner = localStorage.getItem(OWNER);
    if (owner && owner !== user) return say({ at: 0, error: "other" });
    const base: Base = JSON.parse(localStorage.getItem(BASE) ?? "{}");
    let have = await read();
    const gone = new Set(readGone(localStorage));
    if (!pull && !outgoing(have.local, base, gone).some(ready) && !unsentInfo(have.infos)) return;
    // After a progress reset the device is cleared first (Account.tsx), so old things are not sent up again.
    const epoch = await supabase.rpc("progress_epoch");
    if (!epoch.error && epoch.data && !resetApplied(localStorage, epoch.data)) return;
    const from = localStorage.getItem(CURSOR) ?? "1970-01-01T00:00:00Z", rows: Row[] = [];
    for (let at = 0; ; at += 500) {
      const page = await supabase.from("study_sync").select("kind,id,data,deleted,updated_at").gte("updated_at", from).order("updated_at").order("id").range(at, at + 499);
      if (page.error?.code === "PGRST205") return; // the table is not there yet (migration 0042)
      if (page.error) throw page.error;
      rows.push(...(page.data as Row[]));
      if (page.data.length < 500) break;
    }
    localStorage.setItem(OWNER, user);
    have = await read(); // the student may have written while we waited
    // Achievements are merged, never overwritten: a star claimed on any device stays claimed everywhere.
    const ach = rows.filter(r => r.kind === "ach" && r.id === "record" && !r.deleted).pop()?.data as { ach?: unknown; battle?: unknown } | undefined;
    if (ach && typeof ach === "object") {
      writeRec(localStorage, mergeMax(readRec(localStorage), ach.ach));
      writeRecord(localStorage, mergeMax(readRecord(localStorage), ach.battle));
      base[keyOf("ach", "record")] = print(ach);
      have = await read();
    }
    const take = incoming(rows.filter(r => r.kind !== "ach"), have.local, base, gone, join);
    if (take.length) await apply(user, take, have);
    await upload(user, (await read()).notes);
    await uploadInfo(user, await listSaved(), pull);
    have = await read();
    const out = outgoing(have.local, base, new Set(readGone(localStorage))).filter(ready);
    for (let i = 0; i < out.length; i += 200) {
      const part = out.slice(i, i + 200), sent = await supabase.from("study_sync").upsert(part.map(({ kind, id, data, deleted }) => ({ user_id: user, kind, id, data, deleted })));
      if (sent.error) throw sent.error;
    }
    for (const r of out) if (r.deleted) delete base[keyOf(r.kind, r.id)]; else base[keyOf(r.kind, r.id)] = print(r.data);
    localStorage.setItem(BASE, JSON.stringify(base));
    await freeInfo(user, out.filter(r => r.deleted && r.kind === "infographic").map(r => r.id));
    const sentGone = new Set(out.filter(r => r.deleted).map(r => keyOf(r.kind, r.id)));
    localStorage.setItem(GONE, JSON.stringify(readGone(localStorage).filter(k => !sentGone.has(k) && !have.local.has(k))));
    if (rows.length) localStorage.setItem(CURSOR, rows[rows.length - 1].updated_at!);
    last = Date.now();
    say({ at: last, error: "" });
    if (take.some(r => r.kind === "infographic")) dispatchEvent(new Event("medquest:infographics"));
    if (take.some(r => r.kind !== "note")) { dispatchEvent(new Event(CARDS_EVENT)); dispatchEvent(new Event("medquest:wallet")); }
  } catch (e) {
    say({ ...syncState(), error: /study_sync_full/.test(String((e as Error)?.message)) ? "full" : "failed" });
  } finally { running = false; }
}

export function startSync() {
  if (!supabase) return;
  supabase.auth.onAuthStateChange(event => { if (event === "INITIAL_SESSION" || event === "SIGNED_IN") setTimeout(() => void sync(), 3000); });
  document.addEventListener("visibilitychange", () => void sync(!document.hidden && Date.now() - last > 5 * 60_000));
  let soon = 0;
  const later = () => { clearTimeout(soon); soon = window.setTimeout(() => void sync(false), 2000); };
  for (const e of [SOON, SESSION_DONE]) addEventListener(e, later); // a reward taken or a session finished: the other devices should know at once
  addEventListener("online", () => void sync());
  setInterval(() => void sync(false), 5 * 60_000);
}
