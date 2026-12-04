// Drag and drop in the App maker: from the parts palette onto the app, and
// up and down inside the app to reorder.
import { $, $$ } from "../desk.js";

function dropIndex(stage, y) {
  const slots = $$(".mk-slot", stage);
  const i = slots.findIndex((s) => {
    const r = s.getBoundingClientRect();
    return y < r.top + r.height / 2;
  });
  return i < 0 ? slots.length : i;
}
function showDrop(stage, index) {
  const slots = $$(".mk-slot", stage);
  for (const [i, s] of slots.entries()) {
    s.classList.toggle("drop-before", i === index);
    s.classList.toggle("drop-after", index === slots.length && i === slots.length - 1);
  }
  stage.classList.toggle("drop-in", !slots.length);
}
function clearDrop(win) {
  for (const s of $$(".drop-before, .drop-after, .mk-slot.dragging", win)) s.classList.remove("drop-before", "drop-after", "dragging");
  $(".mk-stage", win)?.classList.remove("drop-in");
}
/** Palette parts drag onto the canvas; parts on the canvas drag to reorder. */
export function wireDrag(win, { busy, add, move }) {
  let drag = null;
  win.addEventListener("dragstart", (e) => {
    const tool = e.target.closest?.("[data-add]");
    const slot = e.target.closest?.(".mk-slot");
    if (busy() || (!tool && !slot)) return;
    drag = tool ? { add: tool.dataset.add } : { move: slot.dataset.part };
    slot?.classList.add("dragging");
    e.dataTransfer.effectAllowed = tool ? "copy" : "move";
    e.dataTransfer.setData("text/plain", tool ? tool.dataset.add : slot.dataset.part);
  });
  win.addEventListener("dragover", (e) => {
    const canvas = e.target.closest?.(".am-canvas");
    if (!canvas || !drag || busy()) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = drag.add ? "copy" : "move";
    showDrop($(".mk-stage", win), dropIndex($(".mk-stage", win), e.clientY));
  });
  win.addEventListener("dragleave", (e) => {
    if (!e.relatedTarget || !win.querySelector(".am-canvas").contains(e.relatedTarget)) clearDrop(win);
  });
  win.addEventListener("drop", (e) => {
    if (!e.target.closest?.(".am-canvas") || !drag) return;
    e.preventDefault();
    const at = dropIndex($(".mk-stage", win), e.clientY);
    const got = drag;
    drag = null;
    clearDrop(win);
    if (got.add) add(got.add, at);
    else move(got.move, at);
  });
  win.addEventListener("dragend", () => {
    drag = null;
    clearDrop(win);
  });
}
