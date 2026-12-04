import { $, $$, winBy } from "../desk.js";
import { movePin, raisePin } from "../api/making-boards.js";
import { selectionHtml } from "./making-board-view.js";
import { guard } from "./making-util.js";

export const editing = (el) => $(".pin-text", el)?.isContentEditable;

export function boardPins(state, moveToBoard) {
  let nudgeTimer;
  const pinOf = (id) => state.board?.pins.find((p) => p.id === id);
  const pinEl = (id) => $(`.cork [data-pin="${CSS.escape(id)}"]`, winBy("Boards"));

  function paintSelection(win) {
    const cork = $(".cork", win);
    $(".pin-bar", cork)?.remove();
    for (const el of $$(".cork .pin.sel", win)) el.classList.toggle("sel", el.dataset.pin === state.sel);
    const p = pinOf(state.sel);
    if (!p) {
      state.sel = null;
      return;
    }
    const el = pinEl(p.id);
    if (!el) return;
    el.classList.add("sel");
    cork.insertAdjacentHTML("beforeend", `<div class="pin-bar" role="toolbar" aria-label="Pin options">${selectionHtml(p)}</div>`);
    placeBar(win);
  }
  function placeBar(win) {
    const bar = $(".pin-bar", win);
    const el = state.sel && pinEl(state.sel);
    if (!bar || !el) return;
    const top = el.offsetTop - bar.offsetHeight - 12;
    bar.style.left = `${Math.max(6, el.offsetLeft + el.offsetWidth / 2 - bar.offsetWidth / 2)}px`;
    bar.style.top = `${top < 4 ? el.offsetTop + el.offsetHeight + 12 : top}px`;
  }
  function select(win, el) {
    if (!el) {
      if (state.sel) ((state.sel = null), paintSelection(win));
      return;
    }
    const id = el.dataset.pin;
    const cork = $(".cork", win);
    if (state.sel !== id) {
      state.sel = id;
      // Last in the cork is on top, here and on the server.
      const last = $$(".cork .pin", win).at(-1);
      if (last !== el) {
        cork.insertBefore(el, $(".bd-empty", cork));
        const list = state.board.pins;
        list.push(list.splice(list.findIndex((p) => p.id === id), 1)[0]);
        raisePin(state.id, id);
      }
      paintSelection(win);
    }
  }

  function nudgePin(win, el, event) {
    const step = event.shiftKey ? 32 : 8;
    const pin = pinOf(el.dataset.pin);
    const dx = { ArrowLeft: -step, ArrowRight: step }[event.key] ?? 0;
    const dy = { ArrowUp: -step, ArrowDown: step }[event.key] ?? 0;
    pin.x = Math.max(0, pin.x + dx);
    pin.y = Math.max(0, pin.y + dy);
    el.style.setProperty("--px", `${pin.x}px`);
    el.style.setProperty("--py", `${pin.y}px`);
    placeBar(win);
    clearTimeout(nudgeTimer);
    nudgeTimer = setTimeout(() => movePin(state.id, pin.id, pin.x, pin.y), 300);
  }

  // ---------- dragging ----------
  function drag(win, event) {
    const el = event.target.closest(".cork .pin");
    if (!el || event.button !== 0 || event.target.closest(".pin-x") || editing(el)) return;
    if (getComputedStyle(el).position !== "absolute") return;
    const cork = $(".cork", win);
    const box = cork.getBoundingClientRect();
    const size = el.getBoundingClientRect();
    const px = el.offsetLeft;
    const py = el.offsetTop;
    const [sx, sy] = [event.clientX, event.clientY];
    const [sl, st] = [cork.scrollLeft, cork.scrollTop];
    let [dx, dy] = [0, 0];
    let frame = 0;
    let target = null;
    let ghost = null;
    try {
      el.setPointerCapture(event.pointerId);
    } catch {
      /* stale pointer */
    }
    const hover = (e) => {
      const over = e.clientX < box.left
        ? document.elementsFromPoint(e.clientX, e.clientY).find((n) => n.matches?.(".bd-list [data-board]"))
        : null;
      const next = over && over.dataset.board !== state.id ? over : null;
      if (next !== target) {
        target?.classList.remove("drop-target");
        next?.classList.add("drop-target");
        target = next;
      }
      if (target) {
        if (!ghost) {
          ghost = document.createElement("div");
          ghost.className = "bd-ghost";
          win.append(ghost);
        }
        ghost.textContent = `Move to ${$(".bd-nm", target).textContent}`;
        // The window clips and positions its children, so measure from the window.
        const at = win.getBoundingClientRect();
        Object.assign(ghost.style, { left: `${e.clientX - at.left + 14}px`, top: `${e.clientY - at.top + 12}px` });
      } else if (ghost) {
        ghost.remove();
        ghost = null;
      }
    };
    const move = (e) => {
      const sLeft = cork.scrollLeft - sl;
      const sTop = cork.scrollTop - st;
      dx = Math.max(-px, Math.min(e.clientX - sx + sLeft, cork.scrollLeft + cork.clientWidth - size.width - px));
      dy = Math.max(-py, Math.min(e.clientY - sy + sTop, cork.scrollTop + cork.clientHeight - size.height - py));
      if (Math.abs(dx) + Math.abs(dy) > 4 && !el.classList.contains("dragging")) {
        el.classList.add("dragging");
        $(".pin-bar", cork)?.remove();
      }
      hover(e);
      if (!frame) frame = requestAnimationFrame(() => ((frame = 0), (el.style.translate = `${dx}px ${dy}px`)));
    };
    const up = (e) => {
      cancelAnimationFrame(frame);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      ghost?.remove();
      target?.classList.remove("drop-target");
      if (!el.classList.contains("dragging")) return;
      state.dragged = el;
      setTimeout(() => (state.dragged = null), 80);
      el.classList.remove("dragging");
      el.style.translate = "";
      if (target && e.type === "pointerup") return moveToBoard(win, el, target.dataset.board);
      const [x, y] = [Math.round(px + dx), Math.round(py + dy)];
      el.style.setProperty("--px", `${x}px`);
      el.style.setProperty("--py", `${y}px`);
      const mine = pinOf(el.dataset.pin);
      Object.assign(mine, { x, y });
      guard(win, movePin(state.id, mine.id, x, y));
      state.sel = null; // dropping a pin picks it up again, on top
      select(win, el);
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
  }

  return { drag, nudgePin, paintSelection, pinEl, pinOf, placeBar, select };
}
