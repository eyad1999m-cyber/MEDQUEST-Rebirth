import { useEffect, useMemo, useState } from "react";
import { Heart, ArrowLeft, BookOpen, Hospital, ScrollText } from "lucide-react";
import { Empty, Modal } from "../ui";
import { supabase } from "./client";
import { type Card } from "./card";
import { StudentCard } from "../avatar/StudentCard";
import { studentLook } from "../avatar/colors";
import HospitalMap from "../hospital/HospitalMap";
import { Outside } from "../hospital/Hospital";
import Archive from "../hospital/Archive";
import { hospitalStorage, type HospitalState } from "../hospital/share";
import { checkHistory } from "../hospital/care";
import type { DepartmentId } from "../hospital/departments";
import { tr } from "../i18n";
import { Bestiary } from "../battle/Bestiary";
import { bookData, checkTrophies } from "../battle/trophies";

// Another student's card, opened from a leaderboard, plus what they chose to share (migration 0031). Look only.
type Found = Omit<Card, "created_at" | "is_admin"> & { id: string; member_since: string };
export type SharedBook = { title: string; subject?: string; topics?: string[] };
type Showcase = { hospital: HospitalState | null; books: SharedBook[] | null; archive: unknown[] | null; trophies?: unknown; likes?: number; liked?: boolean };

export function StudentView({ id, studentNo, name, close }: { id: string; studentNo: number; name: string; close: () => void }) {
  const [student, setStudent] = useState<Found | null>(null), [shared, setShared] = useState<Showcase | null>(null), [failed, setFailed] = useState(false);
  const [view, setView] = useState<"card" | "hospital" | "books" | "archive">("card"), [door, setDoor] = useState<DepartmentId>();
  useEffect(() => {
    supabase?.rpc("friend_lookup", { code: studentNo }).then(({ data, error }) => {
      if (error || !Array.isArray(data) || !data[0]) setFailed(true); else setStudent(data[0] as Found);
    });
    supabase?.rpc("student_showcase", { target: id }).then(({ data }) => setShared((Array.isArray(data) && data[0]) || { hospital: null, books: null, archive: null }));
  }, [id, studentNo]);
  const look = useMemo(() => studentLook(student?.avatar, student?.gender), [student?.avatar]);
  const storage = useMemo(() => (shared?.hospital ? hospitalStorage(shared.hospital) : undefined), [shared?.hospital]);
  const history = useMemo(() => checkHistory(shared?.archive ?? []), [shared?.archive]);
  const like = () => {
    if (!shared) return;
    const liked = !shared.liked;
    setShared({ ...shared, liked, likes: Math.max(0, (shared.likes ?? 0) + (liked ? 1 : -1)) });
    supabase?.rpc("like_hospital", { target: id, liked }).then(({ data, error }) => { if (error || data !== liked) setShared(shared); });
  };
  const likeButton = storage && <button type="button" className={"sv-like" + (shared?.liked ? " on" : "")} aria-pressed={!!shared?.liked} onClick={like}><Heart /> {shared?.likes ?? 0}</button>;
  const back = <button type="button" className="hs-go-out" onClick={() => { setView("card"); setDoor(undefined); }}><ArrowLeft /> {tr("Student card")}</button>;

  return (
    <Modal title={name} close={close}>
      {failed ? <Empty>{tr("Could not open this student card. Try again.")}</Empty> : !student ? <Empty>{tr("Loading…")}</Empty> :
        view === "hospital" && storage ? (
          <section className="hs-map-visit sv-wide"><div className="sv-top">{back}{likeButton}</div>{door ? <HospitalMap visiting={storage} door={door} goOutside={() => setDoor(undefined)} /> : <Outside visiting={storage} enter={setDoor} />}</section>
        ) : view === "books" && shared ? (
          // The pixel books with their progress first, then the titles on the Library shelf.
          <section className="sv-wide sv-books">
            {back}
            {!!shared.trophies && <Bestiary data={bookData(checkTrophies(shared.trophies))} />}
            {shared.books?.map((b, i) => (
              <article key={i} className="sv-book"><b><BookOpen /> {b.title}</b>{b.subject && <small>{b.subject}</small>}
                {!!b.topics?.length && <ul>{b.topics.map((t, j) => <li key={j}>{t}</li>)}</ul>}</article>
            ))}
            {!shared.trophies && !shared.books?.length && <Empty>{tr("No books on the shelf yet.")}</Empty>}
          </section>
        ) : view === "archive" && shared?.archive ? (
          <section className="sv-wide">{back}{history.length ? <Archive visiting={history} /> : <Empty>{tr("No patients in the archive yet.")}</Empty>}</section>
        ) : (
          <>
            <StudentCard card={{ ...student, created_at: student.member_since, is_admin: false } as Card} look={look} />
            <div className="sv-share">
              <button disabled={!storage} onClick={() => setView("hospital")}><Hospital /> {tr("Hospital")}</button>
              <button disabled={!shared?.books && !shared?.trophies} onClick={() => setView("books")}><BookOpen /> {tr("Books")}</button>
              <button disabled={!shared?.archive} onClick={() => setView("archive")}><ScrollText /> {tr("Patient archive")}</button>
              {likeButton}
            </div>
            {shared && !storage && !shared.books && !shared.trophies && !shared.archive && <small className="sv-note">{tr("This student keeps their hospital, books and archive private.")}</small>}
          </>
        )}
    </Modal>
  );
}
