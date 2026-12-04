// Sharing boards without a server.
//
// Share packs the whole board into the link: #board=<data> (see
// api/making-board-link.js). Opening wowo with such a link stashes the data
// right away (the desk starts at the sign on screen), cleans the address bar,
// and opens Boards with an "Open shared board" prompt once the desk shows.
// Export and Import move every board through a .json file, as a backup.
import { desk, open, winBy } from "../desk.js";
import { packBoard } from "../api/making-board-link.js";

// ---------- a board link in the address bar ----------
let pending = null;
let deliver = null;

function grab() {
  const m = /^#board=([^&]+)/.exec(location.hash);
  if (!m) return false;
  pending = m[1];
  try {
    history.replaceState(history.state, "", location.pathname + location.search);
  } catch {
    /* the address keeps the hash; harmless */
  }
  return true;
}

/** The board link data waiting to be opened, once. */
export function takePending() {
  const data = pending;
  pending = null;
  return data;
}

/** Opens Boards (or tells the open one) when a board link is waiting and the desk shows. */
function offer() {
  if (!pending || desk.hidden) return;
  const win = winBy("Boards");
  if (!win) return;
  const wasOpen = !win.hidden;
  open(win);
  if (wasOpen) deliver?.(win);
}

/** The Boards window calls this with how to show the prompt in an open window. */
export function watchShared(handler) {
  deliver = handler;
}

try {
  grab();
  addEventListener("hashchange", () => grab() && offer());
  // The desk shows after sign on; wait for the Friend list to open first.
  new MutationObserver(() => pending && !desk.hidden && setTimeout(offer, 450)).observe(desk, {
    attributes: true,
    attributeFilter: ["hidden"]
  });
} catch {
  /* no address bar to read (not in a browser) */
}

// ---------- pictures ----------
/**
 * Draws a picture (a File, a Blob or an image URL) at most `max` pixels on its
 * long side and returns a JPEG data URL, or null if it cannot be read.
 */
export async function shrinkImage(source, max, quality = 0.7) {
  let url = typeof source === "string" ? source : null;
  try {
    if (!url) url = URL.createObjectURL(source);
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", quality);
  } catch {
    return null;
  } finally {
    if (url && typeof source !== "string") URL.revokeObjectURL(url);
  }
}

// ---------- links ----------
/** Links longer than this get their photos left out: chat apps cut long links. */
const LONG = 16000;
const kb = (n) => (n < 1024 ? `${n} bytes` : `${(n / 1024).toFixed(1)} KB`);

/**
 * The link for a board. Photos that live only on this computer go along as a
 * tiny copy, or are left out if the link would get too long; `notes` says so.
 */
export async function shareLink(payload) {
  const notes = [];
  const share = structuredClone(payload);
  const local = share.board.pins.filter((p) => p.kind === "photo" && p.src?.startsWith("data:"));
  let shrunk = 0;
  for (const p of local) {
    const small = await shrinkImage(p.src, 120, 0.5);
    if (small) {
      p.src = small;
      p.shrunk = true;
      shrunk++;
    } else delete p.src;
  }
  let data = await packBoard(share);
  if (data.length > LONG && local.length) {
    for (const p of local) delete p.src;
    data = await packBoard(share);
    notes.push(`${local.length} ${local.length === 1 ? "photo" : "photos"} from this computer left out to keep the link short; they show as blank cards.`);
  } else if (shrunk) {
    notes.push(`${shrunk} ${shrunk === 1 ? "photo" : "photos"} from this computer go along as a tiny, blurry copy.`);
  }
  if (data.length > LONG) notes.push("This link is long. Some chat apps cut long links; Export makes a file you can send instead.");
  const url = `${location.origin}${location.pathname}#board=${data}`;
  return { url, size: kb(url.length), notes };
}

/** Copies text; falls back to selecting it so Ctrl+C works. */
export async function copyText(text, input) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    input?.focus();
    input?.select();
    try {
      return document.execCommand("copy");
    } catch {
      return false;
    }
  }
}

// ---------- files ----------
/** Downloads `value` as a .json file. */
export function downloadJson(value, name) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(value, null, 1)], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.hidden = true;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/** Lets the person pick a file. Resolves with it, or null if they cancel. */
export function pickFile(accept) {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = accept;
    input.hidden = true;
    document.body.append(input);
    input.addEventListener("change", () => (resolve(input.files?.[0] ?? null), input.remove()), { once: true });
    input.addEventListener("cancel", () => (resolve(null), input.remove()), { once: true });
    input.click();
  });
}
