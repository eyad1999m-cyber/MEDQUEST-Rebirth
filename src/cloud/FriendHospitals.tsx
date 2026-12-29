import { useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { Empty, Skeleton } from "../ui";
import { supabase } from "./client";
import { playerId } from "./card";
import HospitalMap from "../hospital/HospitalMap";
import { Outside, VISIT_KEY } from "../hospital/Hospital";
import Views from "../hospital/Views";
import { growth, hospitalStorage, type HospitalState } from "../hospital/share";
import type { DepartmentId } from "../hospital/departments";
import { tr } from "../i18n";

type Row = { id: string; student_no: number; full_name: string | null; state: HospitalState; updated_at: string };

/** Friends' hospitals (migration 0026): pick one and look around; nothing in it can be changed. */
export function FriendHospitals() {
  const [rows, setRows] = useState<Row[] | null>(null), [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(() => sessionStorage.getItem(VISIT_KEY)), [door, setDoor] = useState<DepartmentId>();
  useEffect(() => {
    sessionStorage.removeItem(VISIT_KEY);
    supabase?.rpc("friend_hospitals").then(({ data, error }) => { if (error) setFailed(true); else setRows(data as Row[]); });
  }, []);
  if (failed) return <Empty>{tr("Could not load your friends' hospitals. Check your connection and try again.")}</Empty>;
  if (!rows) return <Skeleton label={"Loading hospitals…"} />;

  const friend = rows.find(r => r.id === open);
  if (friend) {
    const storage = hospitalStorage(friend.state), name = friend.full_name ?? tr("Your friend");
    return (
      <section className="hs-map-visit" aria-label={`${name}'s hospital`}>
        <div className="hs-visit-bar">
          <button type="button" className="hs-go-out" onClick={() => { setOpen(null); setDoor(undefined); }}><ArrowLeft /> {tr("Friends")}</button>
          <h3>{name}'s hospital</h3>
          <Growth storage={storage} />
        </div>
        <Views at={door ? "map" : "outside"} depth={door ? 2 : 1}>{door ? <HospitalMap visiting={storage} door={door} goOutside={() => setDoor(undefined)} /> : <Outside visiting={storage} enter={setDoor} />}</Views>
      </section>
    );
  }
  return (
    <>
      {open && <p className="hs-map-intro">{tr("This friend has not shared a hospital yet.")}</p>}
      {rows.length === 0 ? <Empty>No hospitals to visit yet. Add friends, and their hospitals appear here once they open the app.</Empty> : (
        <ul className="hs-friends">
          {rows.map(r => (
            <li key={r.id}>
              <button type="button" onClick={() => { setOpen(r.id); setDoor(undefined); }}>
                <b>{r.full_name ?? tr("Student")}</b><small>{playerId(r.student_no)}</small>
                <Growth storage={hospitalStorage(r.state)} />
                <span>{tr("Visit hospital")}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function Growth({ storage }: { storage: Storage }) {
  const { open, of, percent } = growth(storage);
  return <span className="hs-growth"><progress value={percent} max={100} aria-label={tr("Hospital growth")} /><small>{percent}% built · {open} of {of} departments open</small></span>;
}
