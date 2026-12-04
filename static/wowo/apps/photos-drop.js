// Drag and drop for the Photos window: files from the computer anywhere on the
// window, and thumbnails dragged onto an album in the sidebar.
//
//   wireDrop(win, {
//     files(files, target),   // dropped files; target is a sidebar [data-drop] value or ""
//     photos(ids, target),    // dropped thumbnails onto a sidebar album
//     dragIds(id),            // the ids to drag when a thumbnail starts moving
//   })
const MIME = "application/x-wowo-photos";

export function wireDrop(win, hooks) {
  let depth = 0;
  const types = (e) => [...(e.dataTransfer?.types ?? [])];
  const isFiles = (e) => types(e).includes("Files");
  const isOurs = (e) => types(e).includes(MIME);
  const mark = (el) => {
    for (const old of win.querySelectorAll(".pm-over")) if (old !== el) old.classList.remove("pm-over");
    el?.classList.add("pm-over");
  };
  const reset = () => {
    depth = 0;
    win.classList.remove("pm-dropping", "pm-dragging");
    mark(null);
  };

  win.addEventListener("dragenter", (e) => {
    if (!isFiles(e) && !isOurs(e)) return;
    e.preventDefault();
    if (isFiles(e)) {
      depth++;
      win.classList.add("pm-dropping");
    }
  });
  win.addEventListener("dragover", (e) => {
    if (!isFiles(e) && !isOurs(e)) return;
    const target = e.target.closest?.("[data-drop]");
    if (isOurs(e) && (!target || target.dataset.drop === "all")) {
      mark(null);
      return; // thumbnails only land on albums
    }
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
    mark(target);
  });
  win.addEventListener("dragleave", (e) => {
    if (isFiles(e) && --depth <= 0) {
      depth = 0;
      win.classList.remove("pm-dropping");
    }
    if (!win.contains(e.relatedTarget)) mark(null);
  });
  win.addEventListener("drop", (e) => {
    const target = e.target.closest?.("[data-drop]")?.dataset.drop ?? "";
    const files = isFiles(e) ? [...(e.dataTransfer.files ?? [])] : [];
    let ids = [];
    if (isOurs(e)) {
      try {
        ids = JSON.parse(e.dataTransfer.getData(MIME) || "[]");
      } catch {
        ids = [];
      }
    }
    if (!files.length && !ids.length) return reset();
    e.preventDefault();
    reset();
    if (files.length) hooks.files(files, target);
    else if (target && target !== "all") hooks.photos(ids, target);
  });

  win.addEventListener("dragstart", (e) => {
    const tile = e.target.closest?.(".pm-tile");
    if (!tile) return;
    const ids = hooks.dragIds(tile.dataset.id);
    e.dataTransfer.setData(MIME, JSON.stringify(ids));
    e.dataTransfer.setData("text/plain", `${ids.length} photo${ids.length === 1 ? "" : "s"}`);
    e.dataTransfer.effectAllowed = "copyMove";
    win.classList.add("pm-dragging");
  });
  win.addEventListener("dragend", reset);
}
