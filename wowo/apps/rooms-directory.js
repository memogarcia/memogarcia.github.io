// Find people (the directory) and the Add friend window.
import { register } from "./registry.js";
import { $, $$, winBy, toast, esc, home_pos } from "../desk.js";
import { showPage } from "./pages.js";
import { openRoom } from "./rooms.js";
import { on } from "../api/mock.js";
import { ME, FRIENDS, addFriend, getPerson } from "../api/people.js";
import * as api from "../api/rooms-directory.js";

const DIR = "wowo directory";
const ADD = "Add friend";
const message = (e) => (e?.message ? e.message : "Something went wrong.");
const label = (el) => el.textContent.trim();
const dir = {
  hood: "film",
  ring: null,
  q: "",
  open: false,
  here: false,
  inRing: false,
  hoods: [],
  suggest: [],
  loaded: false,
  order: new Map(),
  lane: new Map(),
  run: 0,
  timer: 0,
  offs: []
};
// Each neighborhood gets its own window color for its little icon.
const TINT = {
  film: "c-teal",
  skate: "c-orange",
  climbing: "c-sage",
  plants: "c-lime",
  drawing: "c-graph",
  music: "c-grape",
  games: "c-blue",
  cooking: "c-pink",
  books: "c-sun",
  night: "c-grape",
  near: "c-teal"
};
const STATUS = { here: "Here now", away: "Away", off: "Signed off" };

// ---------- the directory ----------
const faces = (list) => list.map((p) => `<span class="bi ${p.color}" title="${esc(p.screenName)}">${esc(p.emoji)}</span>`).join("");
const who = (list) => {
  const n = list.map((p) => p.screenName);
  if (n.length === 1) return `${n[0]} knows them`;
  if (n.length === 2) return `${n[0]} and ${n[1]} know them`;
  return `${n[0]}, ${n[1]} and ${n.length - 2} more know them`;
};
function cardHtml(c) {
  const tags =
    c.tags.map((t) => `<span>${esc(t)}</span>`).join("") + (c.open ? `<span class="open">open to new friends</span>` : "");
  const add = c.isFriend
    ? `<span class="btn done" data-friend>Friend ✓</span>`
    : `<span class="btn go" data-add>Add friend</span>`;
  const note =
    c.status === "away" && c.away ? `Away: ${c.away}` : c.status === "away" ? "Away" : STATUS[c.status];
  return `<article class="card pcard" data-who="${esc(c.screenName)}" tabindex="0">
    <div class="pc-banner ${c.color}"><span class="pc-shots" aria-hidden="true">${c.shots.map((art) => `<i style="background:${esc(art)}"></i>`).join("")}</span></div>
    <div class="pc-head"><span class="bi l ${c.color}">${esc(c.emoji)}</span><div class="pc-id"><div class="nm">${esc(c.screenName)}</div><span class="pc-status ${c.status}" title="${esc(note)}"><i></i>${esc(note)}</span></div></div>
    <div class="line">${esc(c.line)}</div>
    <div class="tags">${tags}</div>
    ${c.mutuals.length ? `<div class="pc-mutual"><span class="pc-faces">${faces(c.mutuals)}</span><span>${esc(who(c.mutuals))}</span></div>` : ""}
    <div class="acts"><a class="btn" href="#page" data-visit>Visit page</a>${add}</div>
  </article>`;
}
const suggestHtml = (c) =>
  `<article class="sug" data-who="${esc(c.screenName)}" tabindex="0"><span class="bi l ${c.color}">${esc(c.emoji)}</span><div class="sug-t"><b>${esc(c.screenName)}</b><small>${esc(who(c.mutuals))}</small></div><span class="btn go" data-add>Add</span></article>`;

const skeleton = () => `<div class="skel-card" aria-hidden="true"><i></i><i></i><i></i></div>`.repeat(4);
const flags = () => ({ open: dir.open, here: dir.here, inRing: dir.inRing });

function paintFilters(win) {
  for (const key of ["open", "here", "inRing"]) {
    const el = $(`[data-flag="${key}"]`, win);
    el?.classList.toggle("on", dir[key]);
    el?.setAttribute("aria-pressed", String(dir[key]));
  }
}
// A push event (a friend signs on, a room changes) redraws the page without
// shuffling it; only the person's own searches and Shuffle reorder.
const keepOrder = (list, order) =>
  list.sort((a, b) => (order.get(a.screenName) ?? 1e3) - (order.get(b.screenName) ?? 1e3));
async function refresh(first = false, keep = false) {
  const win = winBy(DIR);
  const run = ++dir.run;
  if (first) $(".cards", win).innerHTML = skeleton();
  try {
    const hood = dir.hoods.find((h) => h.id === dir.hood);
    const [cards, rings, suggest] = await Promise.all([
      api.searchPeople(dir.q, { hood: dir.q ? null : dir.hood, ring: dir.ring, ...flags() }),
      api.listRings(dir.q ? null : dir.hood),
      dir.q || dir.ring ? [] : api.listSuggestions()
    ]);
    if (run !== dir.run) return;
    if (keep) {
      keepOrder(cards, dir.order);
      keepOrder(suggest, dir.lane);
    }
    dir.order = new Map(cards.map((c, i) => [c.screenName, i]));
    dir.lane = new Map(suggest.map((c, i) => [c.screenName, i]));
    const all = !dir.q && !dir.hood;
    $(".hoods ul", win).innerHTML =
      `<li class="${all ? "on c-teal" : ""}" data-hood="" tabindex="0"><span class="hd-ico c-graph">🌎</span>Everyone</li>` +
      dir.hoods
        .map(
          (h) =>
            `<li class="${h.id === dir.hood && !dir.q ? "on " + TINT[h.id] : ""}" data-hood="${h.id}" tabindex="0"><span class="hd-ico ${TINT[h.id]}">${h.emoji}</span>${esc(h.name)}<small>${h.pages}</small></li>`
        )
        .join("");
    $(".addr .url", win).innerHTML = dir.q
      ? `wowo.social/<b>directory?q=${esc(encodeURIComponent(dir.q))}</b>`
      : `wowo.social/<b>directory${hood ? "/" + hood.slug : ""}</b>`;
    const filtered = dir.open || dir.here || dir.inRing;
    const where = dir.q ? `Search: ${esc(dir.q)}` : hood ? esc(hood.name) : "Everyone";
    $(".crumb", win).innerHTML =
      `Directory › <b>${where}</b> · ${cards.length} ${cards.length === 1 ? "page" : "pages"}${!dir.q && hood && !filtered ? ` of ${hood.pages} · ${hood.rings} rings` : ""} · shuffled`;
    $(".dir-suggest", win).hidden = !suggest.length;
    dir.suggest = suggest;
    $(".sug-row", win).innerHTML = suggest.map(suggestHtml).join("");
    $(".ringrow", win).innerHTML = rings.length
      ? rings
          .map((r) =>
            r.live
              ? `<a class="ringchip live" href="#room" data-room="${r.roomId}"><span class="rc-pulse"></span>${esc(r.name)} <small>${r.pages} pages · room open, ${r.here} here</small></a>`
              : `<span class="ringchip${dir.ring === r.id ? " on" : ""}" data-ring="${r.id}" tabindex="0">${esc(r.name)} <small>${r.pages}</small></span>`
          )
          .join("")
      : `<span class="dir-note">No rings here yet.</span>`;
    $(".cards", win).innerHTML = cards.length
      ? cards.map(cardHtml).join("")
      : `<div class="dir-empty rm-empty"><span aria-hidden="true">🔭</span><b>${dir.q ? `Nobody matches “${esc(dir.q)}”` : "No pages like that yet"}</b><p>${filtered ? "Turn off a filter, or " : ""}try another word, a ring, or an exact screen name.</p>${filtered ? `<button type="button" class="btn" data-act="clear">Clear filters</button>` : ""}</div>`;
    paintFilters(win);
    dir.loaded = true;
  } catch (e) {
    if (run === dir.run)
      $(".cards", win).innerHTML = `<p class="dir-note rm-empty">${esc(message(e))}</p>`;
  }
}
const search = (win) => {
  dir.q = $(".dir-top input", win).value.trim();
  dir.ring = null;
  return refresh();
};
async function addFrom(btn) {
  const name = btn.closest("[data-who]")?.dataset.who;
  if (!name) return;
  btn.textContent = "Added ✓";
  btn.classList.add("done");
  btn.classList.remove("go");
  try {
    await addFriend(name);
    toast(`<b>${esc(name)}</b> is on your friend list now`);
  } catch (e) {
    if (e.code === "already_friends") btn.textContent = "Friend ✓";
    else {
      btn.textContent = "Add friend";
      btn.classList.remove("done");
      btn.classList.add("go");
      toast(esc(message(e)));
    }
  }
}
function dirClick(event, win) {
  const t = event.target;
  const x = t.closest("a.x");
  if (x) return false;
  const hood = t.closest("[data-hood]");
  const flag = t.closest("[data-flag]");
  if (hood) {
    dir.hood = hood.dataset.hood || null;
    dir.ring = null;
    dir.q = "";
    $(".dir-top input", win).value = "";
    refresh();
  } else if (flag) {
    dir[flag.dataset.flag] = !dir[flag.dataset.flag];
    paintFilters(win);
    refresh();
  } else if (t.closest("[data-act=clear]")) {
    Object.assign(dir, { open: false, here: false, inRing: false });
    refresh();
  } else if (t.closest("[data-act=shuffle]")) refresh();
  else if (t.closest(".dir-top .btn")) search(win);
  else if (t.closest(".addr .btn")) {
    api.randomPerson().then(
      (p) => showPage(p.screenName),
      (e) => toast(esc(message(e)))
    );
  } else if (t.closest("a[data-room]")) openRoom(t.closest("a[data-room]").dataset.room);
  else if (t.closest("[data-ring]")) {
    const id = t.closest("[data-ring]").dataset.ring;
    dir.ring = dir.ring === id ? null : id;
    refresh();
  } else if (t.closest("[data-visit]")) showPage(t.closest("[data-who]").dataset.who);
  else if (t.closest("[data-add]")) addFrom(t.closest("[data-add]"));
  else if (t.closest("[data-friend]"))
    toast(`<b>${esc(t.closest("[data-who]").dataset.who)}</b> is already your friend`);
  else if (t.closest("[data-who]")) showPage(t.closest("[data-who]").dataset.who);
  return true;
}

function build(win) {
  $(".dir-main", win).innerHTML = `
    <div class="dir-hero">
      <div class="dir-top"><span class="dir-glass" aria-hidden="true">🔎</span><input class="field" placeholder="Search interests, rings, or an exact screen name" aria-label="Search the directory" autocomplete="off"><button type="button" class="btn go">Search</button></div>
      <div class="dir-pills" role="group" aria-label="Filters">
        <button type="button" class="ph-tab" data-flag="open" aria-pressed="false">🟢 Open to new friends</button>
        <button type="button" class="ph-tab" data-flag="here" aria-pressed="false">Here now</button>
        <button type="button" class="ph-tab" data-flag="inRing" aria-pressed="false">In a ring</button>
        <span class="grow"></span>
        <button type="button" class="btn" data-act="shuffle">🔀 Shuffle</button>
      </div>
    </div>
    <div class="dir-scroll">
      <section class="dir-suggest" hidden aria-label="Through your friends"><h3>THROUGH YOUR FRIENDS</h3><div class="sug-row"></div></section>
      <div class="crumb"></div>
      <h3>RINGS</h3>
      <div class="ringrow"></div>
      <h3>PAGES · RANDOM ORDER</h3>
      <div class="cards"></div>
      <p class="dir-note">No follower counts. No ranking. Shuffle again for a new order.</p>
    </div>`;
}

// ---------- Add friend ----------
const add = { run: 0, timer: 0, found: null };
async function lookup(win) {
  const name = $(".ab input.field", win).value.trim();
  const box = $(".found", win);
  const run = ++add.run;
  add.found = null;
  if (!name) {
    box.hidden = true;
    return;
  }
  box.hidden = false;
  try {
    const p = await getPerson(name);
    if (run !== add.run) return;
    add.found = p;
    const mine = p.screenName === ME.screenName;
    const friend = FRIENDS.includes(p.screenName);
    const where = mine
      ? "That's you"
      : api.whereIs(p.screenName) ||
        (p.status === "here"
          ? "here now"
          : p.away
            ? `away: ${p.away}`
            : "signed off");
    const btn = mine
      ? ""
      : friend
        ? `<span class="btn done" data-friend>Friend ✓</span>`
        : `<span class="btn go" data-add>Add</span>`;
    box.dataset.who = p.screenName;
    box.innerHTML = `<span class="bi m ${p.color}">${p.emoji}</span><div class="txt"><b>${esc(p.screenName)}</b><span class="say">${esc(where)}</span></div>${btn}`;
  } catch (e) {
    if (run !== add.run) return;
    box.removeAttribute("data-who");
    box.innerHTML = `<div class="txt"><span class="say">${esc(e.status === 404 ? `Nobody is called ${name}.` : message(e))}</span></div>`;
  }
}
const lookupSoon = (win, ms = 250) => {
  clearTimeout(add.timer);
  add.timer = setTimeout(() => lookup(win), ms);
};
function addClick(event, win) {
  const t = event.target;
  const btn = t.closest("[data-add]");
  if (btn) {
    const who = add.found.screenName;
    btn.textContent = "Added ✓";
    btn.classList.add("done");
    addFriend(who).then(
      () => toast(`<b>${esc(who)}</b> is on your friend list now`),
      (e) => toast(esc(message(e)))
    );
    return true;
  }
  const copy = t.closest(".share .btn");
  if (copy) {
    navigator.clipboard
      ?.writeText(`https://wowo.social/${ME.screenName}`)
      .catch(() => {});
    copy.textContent = "Copied ✓";
    setTimeout(() => (copy.textContent = "Copy link"), 1800);
    return true;
  }
  return !t.closest("a.x");
}

register({
  name: "directory",
  owns: (l) => l === DIR || l === ADD,
  mount(win) {
    if (win.getAttribute("aria-label") !== DIR) return;
    home_pos.set(win, { x: 70, y: 22, w: 900, h: 640 });
    build(win);
  },
  open(win) {
    if (win.getAttribute("aria-label") === ADD) {
      dir.offs.push(on("friends.changed", () => lookup(win)));
      lookup(win);
      return;
    }
    api.listNeighborhoods().then((hoods) => {
      dir.hoods = hoods;
      refresh(!dir.loaded);
    });
    dir.offs.push(on("friends.changed", () => refresh(false, true)), on("rooms.changed", () => refresh(false, true)));
  },
  close() {
    for (const off of dir.offs) off();
    dir.offs = [];
    clearTimeout(dir.timer);
    clearTimeout(add.timer);
  },
  click: (event, win) =>
    win.getAttribute("aria-label") === DIR
      ? dirClick(event, win)
      : addClick(event, win),
  input(event, win) {
    if (win.getAttribute("aria-label") === ADD) return lookupSoon(win);
    if (!event.target.closest(".dir-top")) return;
    clearTimeout(dir.timer);
    dir.timer = setTimeout(() => search(win), 300);
  },
  key(event, win) {
    if (event.key !== "Enter") return false;
    if (win.getAttribute("aria-label") === ADD) {
      if (event.target.closest("input")) {
        clearTimeout(add.timer);
        lookup(win).then(() => $("[data-add]", win)?.click());
        return true;
      }
    } else if (event.target.closest(".dir-top input")) {
      clearTimeout(dir.timer);
      search(win);
      return true;
    }
    const chip = event.target.closest("[data-hood], [data-ring]");
    if (chip) return void chip.click() || true;
    const card = event.target.closest(".pcard, .sug");
    if (card && event.target === card) return void showPage(card.dataset.who) || true;
    return false;
  }
});
