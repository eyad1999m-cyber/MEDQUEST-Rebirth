import { useState, type FormEvent } from "react";
import { tr } from "../i18n";
import { addPatient, ILLNESS_MAX, MAX_ADDED, NAME_MAX, states, type Added } from "./added";
import { bloods, hairs, illnesses, portrait, type Sex } from "./people";
import { trf } from "./words";

/** The empty page of the archive book where the student writes a patient of their own. */
export default function AddPatient({ close, saved }: { close: () => void; saved: (id: number) => void }) {
  const [p, setP] = useState<Omit<Added, "id" | "age"> & { age: string }>({ name: "", illness: "", sex: "male", hair: "black", blood: "O+", state: "In care", age: "" });
  const [failed, setFailed] = useState(false);
  const save = (e: FormEvent) => {
    e.preventDefault();
    const id = Date.now();
    let ok = false;
    try { ok = addPatient(localStorage, { ...p, id, age: Number(p.age) }); } catch { /* storage full or blocked */ }
    if (ok) saved(id); else setFailed(true);
  };
  const pick = <K extends "sex" | "hair" | "blood" | "state">(label: string, key: K, options: readonly (typeof p)[K][], word: (v: string) => string) => (
    <label>{tr(label)}<select value={p[key]} onChange={e => setP({ ...p, [key]: e.target.value })}>{options.map(v => <option key={v} value={v}>{word(v)}</option>)}</select></label>
  );
  return (
    <form className="hs-page-right hs-write" onSubmit={save}>
      <div className="hs-photo">{portrait(p, "stand").map(src => <img key={src} src={src} alt="" />)}</div>
      <div><h3>{tr("Add a patient")}</h3><p>{tr("For your own notes. Do not write a real patient's name.")}</p></div>
      <div className="hs-fields">
        <label className="wide">{tr("Name")}<input dir="auto" required autoFocus maxLength={NAME_MAX} pattern=".*\S.*" value={p.name} onChange={e => setP({ ...p, name: e.target.value })} /></label>
        <label className="wide">{tr("Diagnosis")}<input dir="auto" required maxLength={ILLNESS_MAX} pattern=".*\S.*" list="hs-illnesses" value={p.illness} onChange={e => setP({ ...p, illness: e.target.value })} /></label>
        <datalist id="hs-illnesses">{illnesses.map(i => <option key={i} value={tr(i)} />)}</datalist>
        <label>{tr("Age")}<input type="number" required min={0} max={120} step={1} value={p.age} onChange={e => setP({ ...p, age: e.target.value })} /></label>
        {pick("Sex", "sex", ["male", "female"] satisfies Sex[], v => tr(v === "male" ? "Male" : "Female"))}
        {pick("Hair colour", "hair", hairs, v => tr(`${v[0].toUpperCase()}${v.slice(1)} hair`))}
        {pick("Blood type", "blood", bloods, v => `${v}\u200e`)}
        {pick("Condition", "state", states, tr)}
      </div>
      {failed && <p className="hs-failed" role="alert">{trf("Not saved. The book holds {n} added patients, or this device has no space left.", { n: MAX_ADDED })}</p>}
      <div className="hs-write-end"><button type="submit" className="hs-add">{tr("Save")}</button><button type="button" onClick={close}>{tr("Cancel")}</button></div>
    </form>
  );
}
