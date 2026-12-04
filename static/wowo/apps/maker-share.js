// Share links for App maker apps. The whole app rides in the link itself:
// https://memo.mx/wowo/#app=<data>, where <data> is the app's JSON squeezed
// with deflate-raw and written in base64url. Nothing is stored on a server.
import { cleanApp } from "../api/making-app-parts.js";

export const SHARE_BASE = "https://memo.mx/wowo/";
const MAX_LINK = 60000;

// Read the link once, as early as possible, and tidy the address bar.
let stashed = "";
{
  const m = /^#app=([\w-]+)$/.exec(globalThis.location?.hash ?? "");
  if (m) {
    stashed = m[1];
    try {
      history.replaceState(null, "", location.pathname + location.search);
    } catch {
      /* some embeds forbid it; the hash just stays */
    }
  }
}

/** The shared app's data from the address the page opened with, once. */
export function takeShared() {
  const data = stashed;
  stashed = "";
  return data;
}

const toB64url = (bytes) => {
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const fromB64url = (text) => {
  const b64 = text.replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(b64 + "===".slice((b64.length + 3) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
};
/** Runs bytes through a (de)compression stream, stopping past `max` bytes. */
async function pipe(bytes, stream, max = Infinity) {
  const reader = new Blob([bytes]).stream().pipeThrough(stream).getReader();
  const chunks = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > max) {
      reader.cancel().catch(() => {});
      throw new Error("too big");
    }
    chunks.push(value);
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const c of chunks) {
    out.set(c, at);
    at += c.length;
  }
  return out;
}

/** Squeezes an app into link data. */
export async function encodeApp(app) {
  if (typeof CompressionStream !== "function") throw new Error("This browser can't make share links.");
  const { id, updated, ...rest } = cleanApp(app);
  const json = new TextEncoder().encode(JSON.stringify(rest));
  return toB64url(await pipe(json, new CompressionStream("deflate-raw")));
}

/** The full share link for an app. */
export async function shareLink(app) {
  const link = `${SHARE_BASE}#app=${await encodeApp(app)}`;
  if (link.length > MAX_LINK) throw new Error("This app is too big for a link. Take out some parts or list items.");
  return link;
}

/** Opens link data back into a clean app. Throws when the link is broken. */
export async function decodeApp(data) {
  if (typeof DecompressionStream !== "function") throw new Error("This browser can't open shared apps.");
  try {
    const bytes = await pipe(fromB64url(data), new DecompressionStream("deflate-raw"), 400000);
    return cleanApp(JSON.parse(new TextDecoder().decode(bytes)));
  } catch {
    throw new Error("That share link is broken. Ask for a new one.");
  }
}
