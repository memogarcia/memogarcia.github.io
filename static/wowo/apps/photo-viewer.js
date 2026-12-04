// The photo viewer: one photo in its own window, with Like, Add to album, Send
// to… and arrow keys. Opened from Photos, Boards, pages and rooms through
// `viewPhoto`. Inside an album the arrows stay in that album.
import { $, $$, desk, open, close, toast, esc, home_pos } from "../desk.js";
import { im } from "../talk.js";
import * as api from "../api/media.js";

const pending = new Set();
const say = (error) => error?.message || "Something went wrong. Try again.";
const when = (iso) =>
  iso
    ? new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })
    : "";
const viewerFor = (id) => $$(".viewer", desk).find((v) => v.dataset.photo === id);
let known = []; // album names for the chips; refreshed whenever a menu opens

const artFor = ({ tone, id = "" }) => {
  if (typeof tone === "string" && /[(#]/.test(tone)) return tone;
  const text = `${tone ?? ""}${id}`;
  let h = 0;
  for (const c of text) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return api.ART[h % api.ART.length];
};

function chips(p) {
  const names = (p.albumIds ?? []).map((id) => known.find((a) => a.id === id)).filter(Boolean);
  return names.map((a) => `<span class="vchip">${esc(a.emoji)} ${esc(a.name)}</span>`).join("");
}

function paint(v, p) {
  v.dataset.photo = p.id;
  v.photo = p;
  $(".ttl", v).textContent = p.caption || "Photo";
  const photo = $(".photo", v);
  photo.style.background = p.art;
  photo.setAttribute("aria-label", p.caption || "Photo");
  $(".vcap", v).textContent = p.caption;
  const who = p.by ? `${p.by === "june.bug" ? "You" : p.by} · ${when(p.takenAt)}` : "";
  $(".vwho", v).textContent = who;
  $(".vin", v).innerHTML = chips(p);
  const like = $("[data-act=like]", v);
  like.classList.toggle("on", p.liked);
  like.textContent = p.liked ? "❤️ Liked" : "🤍 Like";
  $("[data-act=prev]", v).disabled = !p.prevId;
  $("[data-act=next]", v).disabled = !p.nextId;
  $(".vsend", v).hidden = true;
  $(".valbum", v).hidden = true;
  const count = $(".vcount", v);
  count.hidden = !p.total;
  count.textContent = p.total ? `${p.position} of ${p.total}` : "";
  $(".vpos", v).hidden = !(p.prevId || p.nextId);
}

async function refreshNames() {
  try {
    known = await api.listAlbums();
  } catch {
    /* chips just stay as they were */
  }
}

/**
 * Opens a photo in its own viewer. Takes a photo from the media api ({ id, ... })
 * or an element whose background is the picture. With `album`, Back and Next
 * stay inside that album.
 */
export async function viewPhoto(photo, { album } = {}) {
  try {
    let p;
    if (photo instanceof Element) {
      const look = getComputedStyle(photo);
      const image = look.backgroundImage === "none" ? "" : `${look.backgroundImage}, `;
      p = await api.adoptPhoto(`${image}${look.backgroundColor}`);
    } else {
      try {
        p = await api.getPhoto(photo.id, { album });
      } catch (error) {
        if (error.status !== 404 || !(photo.title || photo.owner || photo.tone)) throw error;
        // A photo from someone's page: show it from its own fields.
        p = await api.adoptPhoto(artFor(photo), { key: photo.id, by: photo.owner || "", caption: photo.title || "" });
      }
    }
    if (!known.length) await refreshNames();
    show(p, null, album);
  } catch (error) {
    toast(esc(say(error)));
  }
}

function show(p, from, album) {
  const existing = viewerFor(p.id);
  if (existing) {
    existing.album = album ?? existing.album;
    open(existing);
    existing.focus({ preventScroll: true });
    return;
  }
  let v = from;
  if (!v) {
    v = document.createElement("section");
    v.className = "win c-teal viewer";
    v.dataset.temp = "1";
    v.tabIndex = -1;
    v.setAttribute("aria-label", "Photo");
    v.innerHTML = `<div class="bar"><span class="bi c-teal">📷</span><span class="ttl">Photo</span><a class="x" href="#here">CLOSE</a></div><div class="photo" role="img"></div><div class="vmeta"><div class="vline"><b class="vcap"></b><span class="vcount" hidden></span></div><span class="vwho"></span><div class="vin"></div></div><div class="vfoot"><button type="button" class="btn" data-act="prev">‹ Back</button><button type="button" class="btn" data-act="like"></button><button type="button" class="btn" data-act="album">＋ Album</button><button type="button" class="btn" data-act="send">Send to…</button><button type="button" class="btn" data-act="next">Next ›</button></div><div class="valbum" hidden></div><div class="vsend" hidden></div><span class="vpos" hidden>← → to browse</span>`;
    v.hidden = true;
    desk.insertBefore(v, $(".menu", desk));
    const n = $$(".viewer", desk).length * 24;
    home_pos.set(v, { x: 380 + n, y: 40 + n, w: 500, h: 560 });
  }
  v.album = album;
  paint(v, p);
  if (!from) open(v);
  v.focus({ preventScroll: true });
  if (p.isNew && p.roll) {
    api.markSeen(p.id).then(() => desk.dispatchEvent(new CustomEvent("photos:seen", { detail: { roll: p.roll } })));
  } else if (p.isNew) {
    api.markSeen(p.id).then(() => desk.dispatchEvent(new CustomEvent("photos:seen", { detail: { album } })));
  }
}

async function go(v, id) {
  if (!id || pending.has(id)) return;
  const other = viewerFor(id);
  if (other) {
    open(other);
    return other.focus({ preventScroll: true });
  }
  pending.add(id);
  try {
    show(await api.getPhoto(id, { album: v.album }), v, v.album);
  } catch (error) {
    toast(esc(say(error)));
  } finally {
    pending.delete(id);
  }
}

async function like(v) {
  const p = v.photo;
  const next = !p.liked;
  paint(v, { ...p, liked: next });
  try {
    await api.setLiked(p.id, next);
    p.liked = next;
    desk.dispatchEvent(new CustomEvent("photos:liked"));
  } catch (error) {
    paint(v, p);
    toast(esc(say(error)));
  }
}

async function sendMenu(v) {
  const box = $(".vsend", v);
  $(".valbum", v).hidden = true;
  if (!box.hidden) return void (box.hidden = true);
  box.innerHTML = `<span>Send to</span>`;
  box.hidden = false;
  const rolls = await api.listRolls();
  box.innerHTML = `<span>Send to</span>${rolls.map((r) => `<button type="button" class="ph-tab" data-to="${esc(r.id)}">${esc(r.with.emoji)} ${esc(r.id)}</button>`).join("")}`;
}

async function sendTo(v, to) {
  try {
    await api.sendPhoto(v.photo.id, to);
    $(".vsend", v).hidden = true;
    im(to);
    toast(`Photo ready to send to <b>${esc(to)}</b>`);
  } catch (error) {
    toast(esc(say(error)));
  }
}

async function albumMenu(v) {
  const box = $(".valbum", v);
  $(".vsend", v).hidden = true;
  if (!box.hidden) return void (box.hidden = true);
  box.hidden = false;
  box.innerHTML = `<span>Add to album</span>`;
  try {
    const [list, fresh] = await Promise.all([api.listAlbums(), api.getPhoto(v.photo.id, { album: v.album })]);
    known = list;
    v.photo.albumIds = fresh.albumIds;
    paintAlbumMenu(v);
  } catch (error) {
    box.innerHTML = `<span>${esc(say(error))}</span>`;
  }
}
function paintAlbumMenu(v) {
  const mine = new Set(v.photo.albumIds);
  $(".valbum", v).innerHTML =
    `<span>Add to album</span>` +
    known
      .map(
        (a) =>
          `<button type="button" class="ph-tab${mine.has(a.id) ? " on" : ""}" data-album="${esc(a.id)}" aria-pressed="${mine.has(a.id)}">${mine.has(a.id) ? "✓ " : ""}${esc(a.emoji)} ${esc(a.name)}</button>`
      )
      .join("") +
    `<button type="button" class="ph-tab ph-new" data-act="newalbum">＋ New album</button>`;
  $(".vin", v).innerHTML = chips(v.photo);
}

async function toggleAlbum(v, id) {
  const p = v.photo;
  const has = p.albumIds.includes(id);
  const name = known.find((a) => a.id === id)?.name ?? "the album";
  try {
    if (has) await api.removeFromAlbum(id, p.id);
    else await api.addToAlbum(id, [p.id]);
    p.albumIds = has ? p.albumIds.filter((x) => x !== id) : [...p.albumIds, id];
    paintAlbumMenu(v);
    toast(has ? `Taken out of <b>${esc(name)}</b>` : `Added to <b>${esc(name)}</b>`);
  } catch (error) {
    toast(esc(say(error)));
  }
}

export function viewerClick(event, v) {
  const target = event.target;
  const to = target.closest("[data-to]")?.dataset.to;
  if (to) return (void sendTo(v, to), true);
  const album = target.closest("[data-album]")?.dataset.album;
  if (album) return (void toggleAlbum(v, album), true);
  const act = target.closest("[data-act]")?.dataset.act;
  if (act === "prev") go(v, v.photo.prevId);
  else if (act === "next") go(v, v.photo.nextId);
  else if (act === "like") like(v);
  else if (act === "send") sendMenu(v);
  else if (act === "album") albumMenu(v);
  else if (act === "newalbum") {
    desk.dispatchEvent(new CustomEvent("photos:new-album", { detail: { photoIds: [v.photo.id] } }));
    $(".valbum", v).hidden = true;
  } else return false;
  return true;
}

// Escape closes a viewer and the arrows browse it. os.js ends Escape early, so listen here.
desk.addEventListener("keydown", (event) => {
  const v = event.target.closest?.(".viewer");
  if (!v) return;
  if (event.key === "Escape") close(v);
  else if (event.key === "ArrowLeft") go(v, v.photo.prevId);
  else if (event.key === "ArrowRight") go(v, v.photo.nextId);
  else return;
  event.preventDefault();
});
