import { Brand } from "./Brand";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { IdCard } from "lucide-react";
import { Empty, Skeleton } from "../ui";
import { supabase } from "./client";
import { resetKey } from "./progressReset";
import { avatarSent, holdAvatar, keepCard, keptCard, unsentAvatar, forgetCard } from "./kept";
import { CardContext, cardColumns, type Card } from "./card";
import { tr, useLang } from "../i18n";
import { LangPick } from "../guide/TourOverlay";
import { cardNote, saveTour } from "../guide/tour";
import { Portrait } from "../avatar/Portrait";
import { LOOK_EVENT, original, saveGender, type Gender } from "../avatar/colors";

const looks = { male: original, female: { ...original, gender: "female" as Gender } };
import { readCosmetics } from "../shop/cosmetics";
import { WALLET_EVENT } from "../economy/wallet";

// First sign-in: the student fills the ID card fields (migration 0002) before the app opens.
export function CardSetup({ userId, email, children }: { userId: string; email: string; children: ReactNode }) {
  useLang();
  const [state, setState] = useState<"loading" | "missing" | "done" | "error">("loading"),
    [card, setCard] = useState<Card | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");

  // Held on this device until the account has it, so a doctor changed without internet is not lost.
  const sendAvatar = (avatar: object) => {
    holdAvatar(userId, avatar);
    void supabase!.from("profiles").update({ avatar }).eq("id", userId).then(({ error }) => { if (!error) avatarSent(userId, avatar); });
  };
  // Whether this device already applied the latest progress reset; if not (or no answer), what it holds is old and must not be sent.
  const afterReset = async () => {
    const { data, error } = await supabase!.rpc("progress_epoch");
    return error ? error.code === "PGRST202" : !data || localStorage.getItem(resetKey) === data;
  };
  // The card kept on this device opens the app when the account can't be reached; the account's copy replaces it when it arrives.
  function load() {
    const kept = keptCard(userId), show = () => { if (kept) { setCard((c) => c ?? kept); setState("done"); } };
    setState((s) => (s === "done" ? s : "loading"));
    const wait = setTimeout(show, navigator.onLine ? 5000 : 0);
    supabase!
      .from("profiles")
      .select(cardColumns)
      .eq("id", userId)
      .single<Card>()
      .then(({ data, error }) => {
        clearTimeout(wait);
        if (error) return kept ? show() : setState("error");
        if (data.avatar.again) forgetCard(userId); // the reset: a doctor from before it must not come back
        const unsent = unsentAvatar(userId);
        if (unsent) void afterReset().then((ok) => { if (ok && unsentAvatar(userId)) sendAvatar(unsent); });
        setCard(unsent ? { ...data, avatar: unsent } : data);
        setState(data.full_name && !data.avatar.again ? "done" : "missing"); // "again" is set on the account by the progress reset: the student picks their doctor once more
      });
  }
  useEffect(() => {
    load();
    addEventListener("online", load);
    return () => removeEventListener("online", load);
  }, [userId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (card?.full_name && !card.avatar.again) keepCard(userId, card); }, [card, userId]);
  // The card's choice decides the doctor: this browser's copy (the games) and the saved avatar (what friends see).
  useEffect(() => {
    if (state !== "done" || !card) return;
    saveGender(localStorage, card.gender);
    dispatchEvent(new Event(LOOK_EVENT));
    if ((card.avatar.gender ?? "male") === card.gender) return;
    const avatar = { ...card.avatar, gender: card.gender, bg: (card.avatar as { bg?: string }).bg };
    setCard((c) => c && { ...c, avatar: { ...c.avatar, gender: card.gender } });
    sendAvatar(avatar);
  }, [state, card, userId]);
  // Wearing another background in the Shop updates the doctor others see.
  // Items live on each device, so a device that never wore one leaves the account's background alone; taking it off here still counts.
  const wornHere = useRef(readCosmetics(localStorage).background);
  useEffect(() => {
    if (!card) return;
    const sync = () => {
      const bg = readCosmetics(localStorage).background ?? undefined;
      if (!bg && !wornHere.current) return;
      wornHere.current = bg ?? null;
      if ((card.avatar as { bg?: string }).bg === bg) return;
      const avatar = { ...card.avatar, gender: card.gender, bg } as Card["avatar"];
      // Functional update: another effect may change the avatar in the same render (only bg is touched here).
      setCard((c) => c && { ...c, avatar: { ...c.avatar, bg } as Card["avatar"] });
      sendAvatar(avatar);
    };
    sync();
    addEventListener(WALLET_EVENT, sync);
    return () => removeEventListener(WALLET_EVENT, sync);
  }, [card, userId]);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget),
      text = (name: string) => String(form.get(name) ?? "").trim() || null;
    setBusy(true);
    setError("");
    const { data, error } = await supabase!
      .from("profiles")
      .update({
        full_name: text("full_name"),
        gender: text("gender"),
        academic_year: Number(form.get("academic_year")),
        university: text("university"),
        specialization: text("specialization"),
        avatar: { gender: text("gender") }, // fresh doctor: no outfit or look left from before a reset
      })
      .eq("id", userId)
      .select(cardColumns)
      .single<Card>();
    setBusy(false);
    if (error) return setError("Could not save your card. Check your connection and try again.");
    setCard(data);
    location.hash = "#profile";
    saveTour(localStorage, data.student_no, 0); // new student: show them around
    setState("done");
  }

  // Card loaded: share it with Profile. Avatar saves are best effort; the browser copy stays.
  if (state === "done" && card)
    return (
      <CardContext.Provider
        value={{
          card,
          email,
          // Offline, the server sign-out fails; still end the session on this device.
          signOut: () => void supabase!.auth.signOut().then(({ error }) => error && supabase!.auth.signOut({ scope: "local" })),
          saveAvatar: (look) => {
            // The worn background travels with the doctor so other students see it too.
            const bg = readCosmetics(localStorage).background ?? (card.avatar as { bg?: string }).bg, avatar = { ...(look as object), bg };
            setCard({ ...card, avatar: avatar as Card["avatar"] });
            sendAvatar(avatar);
          },
          saveDetails: async (details) => {
            const { data, error } = await supabase!.from("profiles").update(details).eq("id", userId).select(cardColumns).single<Card>();
            if (error) return "Could not save. Check your connection and try again.";
            setCard(data);
            return null;
          },
        }}
      >
        {children}
      </CardContext.Provider>
    );
  return (
    <main className="auth-gate">
      <Brand />
      <article className="account">
        {state === "loading" ? (
          <Skeleton label={tr("Loading your student card…")} />
        ) : state === "error" ? (
          <>
            <p role="alert" className="account-error">{tr("Your student card could not load.")}</p>
            <button className="account-secondary" onClick={load}>{tr("Retry")}</button>
          </>
        ) : (
          <>
            <h2>
              <IdCard />
              {tr("Create your student card")}
            </h2>
            <div className="card-note">
              <b>{tr(cardNote[0][0])}</b>
              <p>{tr(cardNote[1][0])}</p>
              <LangPick />
            </div>
            <form onSubmit={submit}>
              <label>
                {tr("Full name")}
                <input name="full_name" autoComplete="name" maxLength={80} required defaultValue={card?.full_name ?? ""} />
              </label>
              <fieldset className="card-gender">
                <legend>{tr("Doctor")}</legend>
                <label><input type="radio" name="gender" value="male" required /> <Portrait className="card-doctor" look={looks.male} /> {tr("Male")}</label>
                <label><input type="radio" name="gender" value="female" /> <Portrait className="card-doctor" look={looks.female} /> {tr("Female")}</label>
              </fieldset>
              <label>
                {tr("Academic year")}
                <select name="academic_year" required defaultValue={card?.academic_year ?? ""}>
                  <option value="" disabled>{tr("Choose your year")}</option>
                  {[1, 2, 3, 4, 5, 6, 7].map((y) => <option key={y} value={y}>Year {y}</option>)}
                </select>
              </label>
              <label>
                University (optional)
                <input name="university" maxLength={120} defaultValue={card?.university ?? ""} placeholder={tr("e.g. Nahda University")} />
              </label>
              <label>
                Specialization (optional)
                <input name="specialization" maxLength={80} defaultValue={card?.specialization ?? ""} placeholder={tr("e.g. Surgery")} />
              </label>
              {error && <p role="alert" className="account-error">{error}</p>}
              <button className="account-primary" disabled={busy}>
                {busy ? tr("Saving…") : tr("Create card")}
              </button>
            </form>
          </>
        )}
      </article>
    </main>
  );
}
