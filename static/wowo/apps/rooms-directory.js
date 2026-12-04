// Find people (the directory) and the Add friend window.
//
// The directory lists everyone signed on this hour, from the live API: who is
// here now, who is away and who already signed off. It redraws when anyone's
// presence changes, so the dots are never stale.
import { register } from "./registry.js";
import { $, winBy, toast, esc, home_pos } from "../desk.js";
import { openRoom } from "./rooms.js";
import { im } from "../talk.js";
import { on } from "../api/mock.js";
import { ME, FRIENDS, addFriend, getPerson } from "../api/people.js";
import * as api from "../api/rooms-directory.js";

const DIR = "wowo directory";
const ADD = "Add friend";
const message = (e) => (e?.message ? e.message : "Something went wrong.");
const dir = { status: null, q: "", run: 0, timer: 0, offs: [] };
const STATUS = { here: "Here now", away: "Away", off: "Signed off" };
const VIEWS = [
  ["", "🌎", "Everyone", "all", "c-graph"],
  ["here", "🟢", "Here now", "here", "c-lime"],
  ["away", "🌙", "Away", "away", "c-sun"],
  ["off", "💤", "Signed off", "off", "c-blue"]
];

// ---------- the directory ----------
function cardHtml(p) {
  const note = p.status === "away" && p.away ? `Away: ${p.away}` : STATUS[p.status];
  const line =
    p.status === "here"
      ? "On wowo right now."
      : p.status === "away"
        ? p.away
          ? `“${p.away}”`
          : "Stepped away. Your IM waits for them."
        : "Signed off for now. Back before the hour ends, maybe.";
  const act =
    p.status === "off"
      ? `<span class="btn" aria-disabled="true">Signed off</span>`
      : `<span class="btn go" data-im>${p.status === "away" ? "Leave an IM" : "Send IM"}</span>`;
  return `<article class="card pcard ${p.status}" data-who="${esc(p.screenName)}" tabindex="0">
    <div class="pc-banner ${p.color}"></div>
    <div class="pc-head"><span class="bi l ${p.color}">${esc(p.emoji)}</span><div class="pc-id"><div class="nm">${esc(p.screenName)}</div><span class="pc-status ${p.status}" title="${esc(note)}"><i></i>${esc(note)}</span></div></div>
    <div class="line">${esc(line)}</div>
    <div class="acts">${act}</div>
  </article>`;
}
const skeleton = () => `<div class="skel-card" aria-hidden="true"><i></i><i></i><i></i></div>`.repeat(4);

async function refresh(first = false) {
  const win = winBy(DIR);
  const run = ++dir.run;
  if (first) $(".cards", win).innerHTML = skeleton();
  try {
    const [{ people, counts }, rooms] = await Promise.all([
      api.searchPeople(dir.q, { status: dir.status }),
      api.openRooms().catch(() => [])
    ]);
    if (run !== dir.run) return;
    $(".hoods h3", win).textContent = "THIS HOUR";
    $(".hoods ul", win).innerHTML = VIEWS.map(
      ([id, emoji, name, key, tint]) =>
        `<li class="${(dir.status ?? "") === id ? "on " + tint : ""}" data-status="${id}" tabindex="0"><span class="hd-ico ${tint}">${emoji}</span>${name}<small>${counts[key]}</small></li>`
    ).join("");
    $(".addr .url", win).innerHTML = dir.q
      ? `wowo.social/<b>people?q=${esc(encodeURIComponent(dir.q))}</b>`
      : `wowo.social/<b>people${dir.status ? "/" + dir.status : ""}</b>`;
    const where = dir.q ? `Search: ${esc(dir.q)}` : dir.status ? STATUS[dir.status] : "Everyone";
    $(".crumb", win).innerHTML =
      `People › <b>${where}</b> · ${people.length} ${people.length === 1 ? "person" : "people"} · <span class="dir-live"><i></i>${counts.here} on now</span>`;
    $(".ringrow", win).innerHTML = rooms.length
      ? rooms
          .map(
            (r) =>
              `<a class="ringchip live" href="#room" data-room="${esc(r.id)}"><span class="rc-pulse"></span>${esc(r.emoji ?? "💬")} ${esc(r.name)} <small>${r.people ?? 0} here</small></a>`
          )
          .join("")
      : `<span class="dir-note">No rooms open right now. Start one from Rooms.</span>`;
    $(".cards", win).innerHTML = people.length
      ? people.map(cardHtml).join("")
      : `<div class="dir-empty rm-empty"><span aria-hidden="true">🔭</span><b>${
          dir.q ? `Nobody this hour matches “${esc(dir.q)}”` : counts.all ? `Nobody is ${STATUS[dir.status]?.toLowerCase()}` : "You're the first one here this hour"
        }</b><p>${counts.all ? "Try another name, or look at everyone." : "Send someone your link and they show up here when they sign on."}</p>${
          dir.q || dir.status ? `<button type="button" class="btn" data-act="clear">Show everyone</button>` : ""
        }</div>`;
  } catch (e) {
    if (run === dir.run) $(".cards", win).innerHTML = `<p class="dir-note rm-empty">${esc(message(e))}</p>`;
  }
}
const search = (win) => {
  dir.q = $(".dir-top input", win).value.trim();
  return refresh();
};

function dirClick(event, win) {
  const t = event.target;
  if (t.closest("a.x")) return false;
  const view = t.closest("[data-status]");
  if (view) {
    dir.status = view.dataset.status || null;
    dir.q = "";
    $(".dir-top input", win).value = "";
    refresh();
  } else if (t.closest("[data-act=clear]")) {
    dir.status = null;
    dir.q = "";
    $(".dir-top input", win).value = "";
    refresh();
  } else if (t.closest(".dir-top .btn")) search(win);
  else if (t.closest(".addr .btn")) refresh();
  else if (t.closest("a[data-room]")) openRoom(t.closest("a[data-room]").dataset.room);
  else if (t.closest("[data-im]")) im(t.closest("[data-who]").dataset.who);
  return true;
}

function build(win) {
  $(".addr .btn", win).textContent = "Refresh";
  $(".dir-main", win).innerHTML = `
    <div class="dir-hero">
      <div class="dir-top"><span class="dir-glass" aria-hidden="true">🔎</span><input class="field" placeholder="Search screen names and away messages" aria-label="Search people" autocomplete="off"><button type="button" class="btn go">Search</button></div>
    </div>
    <div class="dir-scroll">
      <div class="crumb"></div>
      <h3>ROOMS OPEN NOW</h3>
      <div class="ringrow"></div>
      <h3>PEOPLE ON WOWO THIS HOUR</h3>
      <div class="cards"></div>
      <p class="dir-note">Everyone signed on this hour, here first. No follower counts, no ranking. Everyone starts fresh at the top of the hour.</p>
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
      : api.whereIs(p);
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
      ?.writeText(`https://wowo.social/i/${encodeURIComponent(ME.screenName)}`)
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
      const url = $(".share .url", win);
      if (url) url.textContent = `wowo.social/i/${ME.screenName}`;
      dir.offs.push(on("friends.changed", () => lookup(win)));
      lookup(win);
      return;
    }
    refresh(true);
    // Someone signs on, goes away or leaves: redraw a moment later, once.
    const soon = () => {
      clearTimeout(dir.timer);
      dir.timer = setTimeout(() => refresh(), 400);
    };
    dir.offs.push(on("presence.changed", soon), on("friends.changed", soon), on("rooms.changed", soon), on("room.members", soon));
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
    const chip = event.target.closest("[data-status]");
    if (chip) return void chip.click() || true;
    const card = event.target.closest(".pcard");
    if (card && event.target === card && !card.classList.contains("off")) return void im(card.dataset.who) || true;
    return false;
  }
});
