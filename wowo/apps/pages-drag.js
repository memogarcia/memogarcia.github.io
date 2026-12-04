// Drag to reorder blocks, with pointer events: in the editor's block list,
// and on the page itself by a block's ⋮⋮ handle.
import { $, $$ } from "../desk.js";

/**
 * hooks: { ready(): boolean, move(id, to), select(id) }
 * Sets `hooks.dragged` for a moment after a drop so the click that follows is ignored.
 */
export function mountDrag(win, hooks) {
  const side = $(".ed-side", win);
  const view = $(".ed-view", win);
  const done = () => {
    hooks.dragged = true;
    setTimeout(() => (hooks.dragged = false), 0);
  };

  // ---------- the list on the left ----------
  side.addEventListener("pointerdown", (down) => {
    const row = down.target.closest(".blist .blk");
    if (!row || !hooks.ready() || down.button !== 0 || down.target.closest("button")) return;
    if (down.pointerType !== "mouse" && !down.target.closest(".grip")) return;
    const rows = $$(".blist .blk", side);
    const from = rows.indexOf(row);
    const rects = rows.map((r) => r.getBoundingClientRect());
    const step = rows.length > 1 ? rects[1].top - rects[0].top : rects[from].height + 4;
    let to = from;
    let moved = false;
    const onMove = (e) => {
      const dy = e.clientY - down.clientY;
      if (!moved && Math.abs(dy) < 5) return;
      if (!moved) {
        moved = true;
        row.classList.add("drag");
        for (const r of rows) r.style.transition = "transform .12s";
        row.style.transition = "none";
      }
      const lo = rects[0].top - rects[from].top;
      const hi = rects[rows.length - 1].top - rects[from].top;
      const y = Math.max(lo, Math.min(hi, dy));
      row.style.transform = `translateY(${y}px)`;
      to = Math.max(0, Math.min(rows.length - 1, from + Math.round(y / step)));
      rows.forEach((r, i) => {
        if (r === row) return;
        r.style.transform =
          from < to && i > from && i <= to ? `translateY(${-step}px)` : from > to && i < from && i >= to ? `translateY(${step}px)` : "";
      });
    };
    const onUp = () => {
      removeEventListener("pointermove", onMove);
      removeEventListener("pointerup", onUp);
      removeEventListener("pointercancel", onUp);
      if (!moved) return;
      done();
      for (const r of rows) r.style.cssText = "";
      row.classList.remove("drag");
      const id = row.dataset.id;
      if (to !== from) hooks.move(id, to);
      hooks.select(id);
      $(`.blist .blk[data-id="${CSS.escape(id)}"]`, side)?.focus({ preventScroll: true });
    };
    addEventListener("pointermove", onMove);
    addEventListener("pointerup", onUp);
    addEventListener("pointercancel", onUp);
  });

  // ---------- the page ----------
  view.addEventListener("pointerdown", (down) => {
    const grip = down.target.closest(".pg-grip");
    const blk = grip?.closest(".pg-blk");
    if (!blk || !hooks.ready() || down.button !== 0) return;
    down.preventDefault();
    const blocks = $$(".pg-grid > .pg-blk", view);
    const from = blocks.indexOf(blk);
    let target = null;
    let after = false;
    blk.classList.add("drag");
    view.classList.add("dragging");
    const clear = () => {
      for (const b of blocks) b.classList.remove("drop-before", "drop-after");
    };
    const onMove = (e) => {
      blk.style.transform = `translate(${e.clientX - down.clientX}px, ${e.clientY - down.clientY}px)`;
      // Scroll the page when dragging near its edges.
      const box = view.getBoundingClientRect();
      if (e.clientY < box.top + 30) view.scrollTop -= 12;
      else if (e.clientY > box.bottom - 30) view.scrollTop += 12;
      blk.style.pointerEvents = "none";
      const over = document.elementFromPoint(e.clientX, e.clientY)?.closest(".pg-grid > .pg-blk");
      blk.style.pointerEvents = "";
      clear();
      target = over && over !== blk ? over : null;
      if (!target) return;
      const r = target.getBoundingClientRect();
      const sideways = target.classList.contains("half");
      after = sideways ? e.clientX > r.left + r.width / 2 : e.clientY > r.top + r.height / 2;
      target.classList.add(after ? "drop-after" : "drop-before");
    };
    const onUp = () => {
      removeEventListener("pointermove", onMove);
      removeEventListener("pointerup", onUp);
      removeEventListener("pointercancel", onUp);
      clear();
      blk.classList.remove("drag");
      blk.style.transform = "";
      view.classList.remove("dragging");
      done();
      if (!target) return;
      let to = blocks.indexOf(target) + (after ? 1 : 0);
      if (from < to) to--;
      if (to !== from) hooks.move(blk.dataset.id, to);
    };
    addEventListener("pointermove", onMove);
    addEventListener("pointerup", onUp);
    addEventListener("pointercancel", onUp);
  });
}
