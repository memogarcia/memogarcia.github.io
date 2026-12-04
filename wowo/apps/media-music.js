// The Music window: what June is playing in her own music app (never streamed
// here), listening together, the playlist, and Show on my page.
import { $, $$, toast, esc } from "../desk.js";
import * as api from "../api/media.js";

const pad = (n) => String(n).padStart(2, "0");
const clock = (s) => `${pad(Math.floor(s / 60))}:${pad(Math.floor(s % 60))}`;
const s = { now: null, list: [], pos: 0, timer: 0, token: 0 };

function stop() {
  clearInterval(s.timer);
  s.timer = 0;
}
function run(win) {
  stop();
  if (s.now?.playing) s.timer = setInterval(() => tick(win), 1000);
}

function paintTime(win) {
  $(".lcd .time", win).textContent = clock(s.pos);
  $(".seek b", win).style.transform = `scaleX(${Math.min(1, s.pos / s.now.track.length)})`;
}

function paintPlayback(win) {
  win.classList.toggle("paused", !s.now.playing);
  $("[data-act=toggle]", win).textContent = s.now.playing ? "Pause" : "Play";
  $(".lcd", win).title = s.now.playing ? "Click to pause" : "Click to play";
}

function paintTrack(win) {
  const { track, with: friend, showOnPage } = s.now;
  $(".marquee span", win).textContent =
    `${track.title.toUpperCase()} · ${track.artist.toUpperCase()}${showOnPage ? " · SHOWS ON YOUR PAGE" : ""} · `;
  for (const li of $$(".pl li", win)) li.classList.toggle("on", li.dataset.id === track.id);
  $(".ttl", win).textContent = friend ? "Music · listening together" : "Music";
  const together = $(".together", win);
  together.hidden = !friend;
  if (friend) {
    together.innerHTML = `<span class="bi c-blue">🐞</span><span class="bi ${esc(friend.color)}">${esc(friend.emoji)}</span><span><b>june.bug</b> and <b>${esc(friend.screenName)}</b> hear the same song</span>`;
  }
  $(".check .box", win).textContent = showOnPage ? "✓" : "";
  paintTime(win);
  paintPlayback(win);
}

function build(win) {
  const tracks = s.list
    .map(
      (t) =>
        `<li data-id="${esc(t.id)}" role="button" tabindex="0"><span>${esc(t.title)} · ${esc(t.artist)}</span><span class="by">${esc(t.by)}</span></li>`
    )
    .join("");
  for (const el of [...win.children]) if (!el.classList.contains("bar")) el.remove();
  const body = document.createElement("div");
  body.className = "mu";
  body.innerHTML = `<div class="together"></div>
<div class="lcd" role="button" tabindex="0"><div class="top"><span class="time">00:00</span><span>FROM YOUR MUSIC APP</span></div><div class="marquee"><span></span></div><div class="eq" aria-hidden="true">${"<i></i>".repeat(16)}</div></div>
<div class="seek"><b></b></div>
<div class="jbctl"><button type="button" class="btn" data-act="prev">Back</button><button type="button" class="btn go" data-act="toggle">Pause</button><button type="button" class="btn" data-act="next">Next</button></div>
<ol class="pl">${tracks}</ol>
<div class="foot"><button type="button" class="check" data-act="show"><span class="box">✓</span>Show on my page</button><span class="mu-err" role="status"></span></div>`;
  win.append(body);
}

async function sync(call, win) {
  const token = ++s.token;
  try {
    const next = await call();
    if (token !== s.token) return;
    s.now = next;
    s.pos = next.position;
    $(".mu-err", win).textContent = "";
    paintTrack(win);
    run(win);
  } catch (error) {
    if (token === s.token) $(".mu-err", win).textContent = error?.message || "Could not reach your music.";
  }
}

function tick(win) {
  if (!s.now?.playing || !win.isConnected || win.hidden) return stop();
  s.pos += 1;
  if (s.pos >= s.now.track.length) return void sync(() => api.skipTrack(1), win);
  paintTime(win);
}

const toggle = (win) => sync(() => api.setPlayback(!s.now.playing, s.pos), win);

export const music = {
  async open(win) {
    const token = ++s.token;
    try {
      const [now, list] = await Promise.all([api.getNowPlaying(), api.getPlaylist()]);
      if (token !== s.token) return;
      s.now = now;
      s.list = list;
      s.pos = now.position;
      build(win);
      paintTrack(win);
      run(win);
    } catch (error) {
      if (token === s.token) toast(esc(error?.message || "Could not reach your music."));
    }
  },
  close() {
    s.token++;
    stop();
    // Remember where it stopped, so it picks up from there next time.
    if (s.now) api.setPlayback(s.now.playing, s.pos).catch(() => {});
  },
  click(event, win) {
    if (!s.now) return false;
    const t = event.target;
    const li = t.closest(".pl li");
    if (li) return (void sync(() => api.playTrack(li.dataset.id), win), true);
    if (t.closest(".lcd")) return (void toggle(win), true);
    const act = t.closest("[data-act]")?.dataset.act;
    if (act === "toggle") toggle(win);
    else if (act === "next") sync(() => api.skipTrack(1), win);
    else if (act === "prev") sync(() => (s.pos > 3 ? api.playTrack(s.now.track.id) : api.skipTrack(-1)), win);
    else if (act === "show") {
      const show = !s.now.showOnPage;
      s.now.showOnPage = show;
      paintTrack(win);
      api.setShowOnPage(show).catch((error) => {
        s.now.showOnPage = !show;
        paintTrack(win);
        toast(esc(error?.message || "Could not save that."));
      });
    } else return false;
    return true;
  }
};
