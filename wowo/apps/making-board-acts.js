// What you can do to a board's pins: add (note, photo, image link, link,
// friend, plan, song), edit, recolor, open, remove, tidy, move to another
// board. Share, Export and Import live here too.
import { $, esc, toast } from "../desk.js";
import * as api from "../api/making-boards.js";
import { listPlans } from "../api/making.js";
import * as media from "../api/media.js";
import { listFriends } from "../api/people.js";
import { im } from "../talk.js";
import * as mediaApp from "./media.js";
import { guard, say } from "./making-util.js";
import { openPlanByTitle } from "./making-plans.js";
import { EDIT, pinHtml } from "./making-board-view.js";
import { shrinkImage, shareLink, copyText, downloadJson, pickFile } from "./making-board-share.js";
import { safeUrl, cleanShare, unpackBoard } from "../api/making-board-link.js";

const openUrl = (url) => {
  const safe = safeUrl(url);
  if (safe) window.open(safe, "_blank", "noopener,noreferrer");
  else toast("This pin has no web address. Edit it to add one.");
};

export function boardActs(ctx) {
  const { state, paintBar, refreshList, showBoard, applyFilter, emptyCheck, pinEl, pinOf, select, paintSelection } = ctx;

  // ---------- adding ----------
  /** Puts something on the board at a free spot and lets it drop in. */
  async function pinSomething(win, fields) {
    state.menu = null;
    const added = await guard(win, api.addPin(state.id, fields));
    if (!added) return paintBar(win);
    state.board.pins.push(added);
    $(".bd-empty", win).insertAdjacentHTML("beforebegin", pinHtml(added, true, state.sel));
    emptyCheck(win);
    applyFilter(win);
    refreshList(win);
    paintBar(win);
    const el = pinEl(added.id);
    el?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
    state.sel = null;
    select(win, el);
    return added;
  }

  async function openKind(win, kind) {
    if (kind === "sticky") {
      const added = await pinSomething(win, { kind: "sticky", text: "New note. Double-click to write." });
      if (added) setTimeout(() => ctx.startEdit(win, pinEl(added.id)), 60);
      return;
    }
    const items = async (load) => {
      try {
        return (await load()) ?? [];
      } catch {
        return [];
      }
    };
    if (kind === "photo") state.menu = { step: "photo", items: (await items(async () => (await media.listLibrary("all")).photos)).slice(0, 12) };
    else if (kind === "person") state.menu = { step: "person", items: await items(listFriends) };
    else if (kind === "ticket") state.menu = { step: "plan", items: await items(listPlans) };
    else if (kind === "song") state.menu = { step: "song", items: await items(() => media.getPlaylist()) };
    else state.menu = { step: kind };
    paintBar(win);
  }

  async function photoFile(win) {
    state.menu = null;
    paintBar(win);
    const file = await pickFile("image/*");
    if (!file) return;
    const src = await shrinkImage(file, 640, 0.78);
    if (!src) return say(win, "That file is not a picture this browser can read.");
    const caption = file.name.replace(/\.[^.]+$/, "").slice(0, 40);
    pinSomething(win, { kind: "photo", src, caption });
  }

  /** Clicks inside the add popover: a photo, a friend, a plan or a song. */
  function pick(win, t) {
    const found = (attr, key) => state.menu?.items?.find((x) => x[key] === t.closest(`[${attr}]`).getAttribute(attr));
    if (t.closest("[data-photo]")) {
      const p = found("data-photo", "id");
      return pinSomething(win, { kind: "photo", bg: p.art, caption: p.caption || "", by: p.by });
    }
    if (t.closest("[data-friend]")) {
      const f = found("data-friend", "screenName");
      return pinSomething(win, { kind: "person", screenName: f.screenName, note: "friend · wowo page" });
    }
    if (t.closest("[data-plan]")) {
      const p = found("data-plan", "id");
      return pinSomething(win, { kind: "ticket", dow: p.dow, day: p.day, title: p.title, detail: `${p.time ?? ""}${p.place ? ` · ${p.place}` : ""}` });
    }
    if (t.closest("[data-song]")) {
      const s = found("data-song", "id");
      return pinSomething(win, { kind: "song", title: s.title, artist: s.artist });
    }
    return null;
  }

  /** The image-link, link and edit forms. */
  function submitForm(win, form) {
    const val = (name) => $(`[name=${name}]`, form)?.value.trim() ?? "";
    const kind = form.dataset.form;
    if (kind === "image") {
      const src = safeUrl(val("src"));
      if (!src) return say(win, "Paste an image address that starts with https://");
      return pinSomething(win, { kind: "photo", src, caption: val("caption") });
    }
    if (kind === "link") {
      const raw = val("url");
      const url = safeUrl(/^[\w-]+\.[\w.-]+/.test(raw) && !/^https?:/i.test(raw) ? `https://${raw}` : raw);
      if (!url) return say(win, "Paste an address that starts with https://");
      return pinSomething(win, { kind: "link", url, title: val("title") || new URL(url).host.replace(/^www\./, ""), note: "" });
    }
    if (kind === "edit") return saveEdit(win, form, val);
  }

  // ---------- changing ----------
  async function saveEdit(win, form, val) {
    const pin = pinOf(state.menu?.id);
    if (!pin) return;
    const fields = {};
    for (const [k] of EDIT[pin.kind]) if ($(`[name=${k}]`, form)) fields[k] = val(k);
    if ("url" in fields && fields.url && !safeUrl(fields.url)) return say(win, "Web addresses start with https://");
    if ("src" in fields && fields.src && !safeUrl(fields.src)) return say(win, "Image addresses start with https://");
    if (pin.kind === "photo" && "src" in fields && !fields.src && !pin.bg) delete fields.src;
    const done = await guard(win, api.updatePin(state.id, pin.id, fields));
    if (!done) return;
    state.menu = null;
    replacePin(win, done);
    paintBar(win);
  }

  /** Swaps a pin's element for a fresh one, keeping its place in the stack. */
  function replacePin(win, p) {
    const list = state.board.pins;
    list[list.findIndex((x) => x.id === p.id)] = p;
    const el = pinEl(p.id);
    if (!el) return;
    el.insertAdjacentHTML("afterend", pinHtml(p, false, state.sel));
    el.remove();
    applyFilter(win);
    paintSelection(win);
  }

  async function edit(win, el) {
    if (el.dataset.kind === "sticky") return ctx.startEdit(win, el);
    state.menu = { step: "edit", id: el.dataset.pin };
    paintBar(win);
    $(".bd-menu input", win)?.focus();
  }

  async function recolor(win, kind, name) {
    const pin = pinOf(state.sel);
    if (!pin) return;
    const done = await guard(win, kind === "tint" ? api.setPinTint(state.id, pin.id, name) : api.setPinColor(state.id, pin.id, name));
    if (done) replacePin(win, done);
  }

  async function remove(win, el) {
    const id = state.id;
    const pin = pinOf(el.dataset.pin);
    if (state.sel === el.dataset.pin) state.sel = null;
    el.remove();
    paintSelection(win);
    emptyCheck(win);
    const gone = await guard(win, api.removePin(id, el.dataset.pin));
    if (!gone) return showBoard(win, id);
    state.board.pins = state.board.pins.filter((p) => p.id !== gone.id);
    refreshList(win);
    paintBar(win);
    toast(`Removed from <b>${esc(state.board.name)}</b>. <b>Undo</b>`, {
      ms: 5000,
      onClick: async () => {
        const back = await guard(win, api.addPin(id, pin ?? gone));
        if (back && state.id === id) showBoard(win, id);
        else refreshList(win);
      }
    });
  }

  function activate(win, el) {
    const pin = pinOf(el.dataset.pin);
    if (!pin) return;
    if (pin.kind === "photo") {
      if (pin.src && !pin.src.startsWith("data:")) openUrl(pin.src);
      else if (mediaApp.viewPhoto) mediaApp.viewPhoto($(".img", el));
    } else if (pin.kind === "person") im(pin.screenName);
    else if (pin.kind === "ticket") openPlanByTitle(pin.title);
    else if (pin.kind === "link") openUrl(pin.url);
    else if (pin.kind === "song") toast(`♫ <b>${esc(pin.title)}</b> plays in Music`);
  }

  async function tidy(win) {
    const cork = $(".cork", win);
    const pins = await guard(win, api.arrangePins(state.id));
    if (!pins) return;
    cork.classList.add("tidy");
    for (const p of pins) {
      const el = pinEl(p.id);
      el?.style.setProperty("--px", `${p.x}px`);
      el?.style.setProperty("--py", `${p.y}px`);
      el?.style.setProperty("--r", `${p.r}deg`);
    }
    state.board.pins = pins;
    cork.scrollTo({ top: 0, left: 0, behavior: "smooth" });
    for (const ms of [60, 250, 520]) setTimeout(() => ctx.placeBar(win), ms);
    setTimeout(() => cork.classList.remove("tidy"), 700);
  }

  async function moveToBoard(win, el, to) {
    const from = state.id;
    const pin = pinOf(el.dataset.pin);
    if (!pin) return;
    const moved = await guard(win, api.movePinToBoard(from, pin.id, to));
    if (!moved) return;
    el.classList.add("leaving");
    setTimeout(() => el.remove(), 180);
    state.board.pins = state.board.pins.filter((p) => p.id !== pin.id);
    if (state.sel === pin.id) state.sel = null;
    paintSelection(win);
    emptyCheck(win);
    paintBar(win);
    refreshList(win);
    toast(`Moved to <b>${esc(moved.toName)}</b>. <b>Undo</b>`, {
      ms: 5000,
      onClick: async () => {
        await guard(win, api.movePinToBoard(to, pin.id, from));
        showBoard(win, state.id);
      }
    });
  }

  // ---------- boards ----------
  async function deleteBoard(win) {
    const name = state.board.name;
    const gone = await guard(win, api.deleteBoard(state.id));
    if (!gone) return;
    state.id = null;
    await showBoard(win, null);
    toast(`Deleted <b>${esc(name)}</b> from this computer. <b>Undo</b>`, {
      ms: 7000,
      onClick: async () => {
        const back = await guard(win, api.restoreBoard(gone));
        if (back) showBoard(win, back.id);
      }
    });
  }

  async function share(win) {
    if (state.menu?.step === "share") return ((state.menu = null), paintBar(win));
    const id = state.id;
    state.menu = { step: "share" };
    paintBar(win);
    const payload = await guard(win, api.shareable(id));
    if (!payload || state.menu?.step !== "share" || state.id !== id) return;
    try {
      Object.assign(state.menu, await shareLink(payload));
    } catch {
      state.menu = null;
      say(win, "This board could not be packed into a link. Try Export instead.");
    }
    paintBar(win);
    $(".bd-share input", win)?.select();
  }

  async function copyLink(win) {
    const ok = await copyText(state.menu?.url ?? "", $(".bd-share input", win));
    toast(ok ? "Link copied. Paste it to a friend." : "Press Ctrl+C (or ⌘C) to copy the link.");
  }

  async function exportAll(win) {
    const data = await guard(win, api.exportBoards());
    if (!data) return;
    downloadJson(data, `wowo-boards-${new Date().toISOString().slice(0, 10)}.json`);
    toast(`Saved ${data.boards.length} ${data.boards.length === 1 ? "board" : "boards"} to a file`);
  }

  /** Import a backup (every board) or one board, from a .json file or a pasted link. */
  async function importFile(win) {
    const file = await pickFile(".json,application/json");
    if (!file) return;
    let data;
    try {
      if (file.size > 30e6) throw new Error("too big");
      data = JSON.parse(await file.text());
    } catch {
      return say(win, "That file is not a wowo boards file.");
    }
    if (Array.isArray(data?.boards)) {
      const done = await guard(win, api.importBackup(data));
      if (!done) return;
      toast(`Imported: ${done.added} new, ${done.merged} merged`);
      return showBoard(win, done.first ?? state.id);
    }
    try {
      if (!Array.isArray((data?.board ?? data)?.pins)) throw new Error("no pins");
      return ctx.prompt(win, data.board ? cleanShare(data) : cleanShare({ by: "a file", board: data }));
    } catch {
      say(win, "That file is not a wowo boards file.");
    }
  }

  /** The board inside a link's data, ready for the prompt; or an error to show. */
  async function readLink(data) {
    try {
      return cleanShare(await unpackBoard(data));
    } catch {
      return { error: "The link may be cut off. Ask for it again, or ask for an exported file." };
    }
  }

  return {
    pinSomething, openKind, photoFile, pick, submitForm, edit, recolor, remove, activate, tidy,
    moveToBoard, deleteBoard, share, copyLink, exportAll, importFile, readLink
  };
}
