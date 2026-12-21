/** Pointer-down handler that scrolls `box` as the pointer is dragged: the hand tool for a zoomed picture. */
export function pan(box: HTMLElement | null) {
  return (e: React.PointerEvent) => {
    if (!box) return;
    e.preventDefault();
    e.stopPropagation();
    const sx = e.clientX, sy = e.clientY, left = box.scrollLeft, top = box.scrollTop;
    const move = (m: PointerEvent) => { box.scrollLeft = left - (m.clientX - sx); box.scrollTop = top - (m.clientY - sy); };
    const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };
}
