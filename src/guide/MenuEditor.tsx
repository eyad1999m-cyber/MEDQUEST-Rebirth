import { useEffect, useRef, useState, type PointerEvent } from "react";
import { ArrowDown, ArrowUp, ChevronDown, Eye, EyeOff, GripVertical, ListOrdered } from "lucide-react";
import { t, tr } from "../i18n";
import { LOCKED, put, saveLayout, step, toggle, useLayout } from "../menuLayout";
import { menuGroups, pages } from "../navigation";

const icon = Object.fromEntries(pages);
type Drag = { name: string; from: number; y: number; after: string | null };

/** Arrange the side menu: drag by the dots or use the arrows, and hide what is not needed. */
export function MenuEditor() {
  const layout = useLayout(menuGroups), list = useRef<HTMLDivElement>(null), finger = useRef(0);
  const [drag, setDrag] = useState<Drag | null>(null), on = !!drag;
  const isGroup = (n: string) => layout.groups.some(([g]) => g === n);
  const follow = () => setDrag((d) => {
    if (!d) return d;
    const above = [...list.current!.querySelectorAll<HTMLElement>(isGroup(d.name) ? ".me-group" : ".me-row")]
      .filter((r) => { const b = r.getBoundingClientRect(); return r.dataset.name !== d.name && b.top + b.height / 2 < finger.current; });
    return { ...d, y: finger.current + scrollY - d.from, after: above.at(-1)?.dataset.name ?? null };
  });
  // Near the top or bottom of the screen the page scrolls, so a row can go further than one screen.
  useEffect(() => {
    if (!on) return;
    const id = setInterval(() => {
      const by = finger.current < 130 ? -9 : finger.current > innerHeight - 70 ? 9 : 0;
      if (by) { scrollBy(0, by); follow(); }
    }, 16);
    return () => clearInterval(id);
  }, [on]);
  const grip = (name: string) => ({
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      if (e.button) return;
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      finger.current = e.clientY;
      setDrag({ name, from: e.clientY + scrollY, y: 0, after: name });
    },
    onPointerMove: (e: PointerEvent) => { if (on) { finger.current = e.clientY; follow(); } },
    onPointerUp: () => { if (drag) saveLayout(put(layout, drag.name, drag.after)); setDrag(null); },
    onPointerCancel: () => setDrag(null),
  });
  // Where the row will land: a group lands after the last page of the group above it.
  const line = drag && drag.after !== drag.name ? (isGroup(drag.name) && layout.groups.find(([g]) => g === drag.after)?.[1].at(-1)) || drag.after : undefined;
  const row = (name: string, group: boolean) => {
    const Icon = icon[name], off = layout.hidden.includes(name), say = (s: string) => tr(s).replace("{x}", t(name));
    return (
      <div key={name} role="listitem" data-name={name} style={drag?.name === name ? { translate: `0 ${drag.y}px` } : undefined}
        className={`me-row${group ? " me-group" : ""}${off ? " off" : ""}${drag?.name === name ? " held" : ""}${line === name ? " land" : ""}${line === null && name === layout.groups[0][0] ? " land-top" : ""}`}>
        <span className="me-grip" title={tr("Drag to move")} {...grip(name)}><GripVertical /></span>
        {Icon && <Icon />}
        <b>{t(name)}</b>
        {!group && name !== LOCKED && <button aria-pressed={off} aria-label={say(off ? "Show {x} in the menu" : "Hide {x} from the menu")} onClick={() => saveLayout({ ...layout, hidden: toggle(layout.hidden, name) })}>{off ? <EyeOff /> : <Eye />}</button>}
        <button aria-label={say("Move {x} up")} disabled={step(layout, name, -1) === layout} onClick={() => saveLayout(step(layout, name, -1))}><ArrowUp /></button>
        <button aria-label={say("Move {x} down")} disabled={step(layout, name, 1) === layout} onClick={() => saveLayout(step(layout, name, 1))}><ArrowDown /></button>
      </div>
    );
  };
  return (
    <details className="menu-editor">
      <summary><ListOrdered /><span><b>{tr("Arrange your menu")}</b><span>{tr("Hide what you don't need, and put the rest in your own order.")}</span></span><ChevronDown /></summary>
      <p>{tr("Drag a row by its dots, or use the arrows. The eye hides a page from the menu; it still opens from here. Saved on this device.")}</p>
      <div ref={list} role="list" className="me-list">
        {layout.groups.flatMap(([group, items]) => [row(group, true), ...items.map((name) => row(name, false))])}
      </div>
      <button className="me-reset" onClick={() => saveLayout(null)}>{tr("Back to the original menu")}</button>
    </details>
  );
}
