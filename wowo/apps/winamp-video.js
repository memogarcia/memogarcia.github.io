// Winamp Video: a YouTube player with a queue, beside the Music window.
//
// - Paste a YouTube link (or an 11-letter video id). ADD puts it at the end of
//   the queue, NEXT right after what is playing.
// - When a video ends the next one plays. A video YouTube will not embed is
//   skipped, with a line saying why.
// - The queue and where you are in it stay in this browser (localStorage).
// - Playing a video pauses Winamp's music, and playing music pauses the video.
// - The YouTube player script loads the first time the window opens.
import { register } from "./registry.js";
import { $, desk, menu, open, winBy, esc, home_pos } from "../desk.js";
import { ME } from "../api/mock.js";
import * as audio from "./winamp-audio.js";
import { pause as pauseMusic } from "./media-music.js";

const LABEL = "Winamp Video";
const KEY = "wowo.video.queue";
const ID = /^[\w-]{11}$/;
const REASON = {
  2: "that link has a bad video id",
  5: "the browser can't play it",
  100: "it was removed or is private",
  101: "its owner doesn't allow embedding",
  150: "its owner doesn't allow embedding"
};

const store = {
  read() {
    try {
      const v = JSON.parse(localStorage.getItem(KEY) ?? "null");
      if (v && Array.isArray(v.list)) return { list: v.list.filter((x) => ID.test(x?.id)), at: Number(v.at) || 0 };
    } catch {}
    return { list: [], at: -1 };
  },
  write() {
    try {
      localStorage.setItem(KEY, JSON.stringify({ list: q.list, at: q.at }));
    } catch {}
  }
};

/** @type {{ list: { id: string, title: string, by: string }[], at: number }} */
const q = store.read();
if (q.at >= q.list.length) q.at = q.list.length - 1;
let player = null; // YT.Player once the API is ready
let ready = null; // promise of the API
let playing = false;
let done = false; // the last video in the queue ended

/** The video id in a YouTube link, or null. */
export function videoId(text) {
  const t = String(text).trim();
  if (ID.test(t)) return t;
  let u;
  try {
    u = new URL(/^[a-z]+:\/\//i.test(t) ? t : `https://${t}`);
  } catch {
    return null;
  }
  const host = u.hostname.replace(/^(www|m|music)\./, "");
  let id = null;
  if (host === "youtu.be") id = u.pathname.split("/")[1];
  else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    if (u.pathname === "/watch") id = u.searchParams.get("v");
    else id = u.pathname.match(/^\/(?:shorts|embed|live|v)\/([\w-]{11})/)?.[1];
  }
  return id && ID.test(id) ? id : null;
}

// ---------- the window ----------
const win = document.createElement("section");
win.className = "win wa-win wa-video c-graph";
win.setAttribute("aria-label", LABEL);
win.style.cssText = "--x:330px;--y:40px;--w:460px;--h:560px;--z:2";
win.hidden = true;
win.innerHTML = `<div class="bar"><span class="bi c-graph">📺</span><span class="ttl">Winamp Video</span><a class="x" href="#here">CLOSE</a></div>
<div class="wv">
  <div class="wv-screen"><div class="wv-player"></div><p class="wv-idle">PASTE A YOUTUBE LINK BELOW</p></div>
  <div class="wv-now" aria-live="polite"><span class="wv-np">NOTHING PLAYING</span></div>
  <div class="wv-ctl">
    <button type="button" data-v="prev" aria-label="Previous video">◀◀</button>
    <button type="button" data-v="toggle" aria-label="Play or pause">▶ ❚❚</button>
    <button type="button" data-v="next" aria-label="Next video">▶▶</button>
    <span class="wv-count"></span>
    <button type="button" data-v="clear" aria-label="Clear the queue">CLEAR</button>
  </div>
  <form class="wv-add">
    <input class="wv-in" name="url" placeholder="youtube.com/watch?v=… or youtu.be/…" aria-label="YouTube link" autocomplete="off" spellcheck="false">
    <button type="submit" value="end" title="Add to the end of the queue">ADD</button>
    <button type="submit" value="next" title="Play right after this one">NEXT</button>
  </form>
  <p class="wv-msg" role="status" hidden></p>
  <p class="wv-note">Only add videos you have the right to share. You're responsible for what you add.</p>
  <ol class="wv-queue" aria-label="Video queue"></ol>
</div>`;
desk.insertBefore(win, menu);
home_pos.set(win, { x: 330, y: 40, w: 460, h: 560 });

const say = (text) => {
  const m = $(".wv-msg", win);
  m.textContent = text;
  m.hidden = !text;
  clearTimeout(say.t);
  if (text) say.t = setTimeout(() => (m.hidden = true), 5000);
};

function render() {
  const cur = q.list[q.at];
  $(".wv-np", win).textContent = cur ? `${q.at + 1}. ${cur.title}` : "NOTHING PLAYING";
  $(".wv-idle", win).hidden = Boolean(cur);
  $(".wv-count", win).textContent = q.list.length ? `${q.list.length} IN QUEUE` : "";
  $(".wv-queue", win).innerHTML = q.list.length
    ? q.list
        .map(
          (v, i) => `<li class="${i === q.at ? "on" : ""}" data-i="${i}">
      <button type="button" class="wv-play" data-v="play" aria-label="Play ${esc(v.title)}"><img src="https://i.ytimg.com/vi/${v.id}/default.jpg" alt="" loading="lazy" width="48" height="36"><span class="wv-t"><b>${i + 1}. ${esc(v.title)}</b><small>added by ${esc(v.by)}</small></span></button>
      <span class="wv-row">
        <button type="button" data-v="up" aria-label="Move up"${i ? "" : " disabled"}>▲</button>
        <button type="button" data-v="down" aria-label="Move down"${i < q.list.length - 1 ? "" : " disabled"}>▼</button>
        <button type="button" data-v="remove" aria-label="Remove from queue">✕</button>
      </span>
    </li>`
        )
        .join("")
    : `<li class="wv-empty">The queue is empty.</li>`;
}

// ---------- the YouTube player ----------
function loadApi() {
  if (ready) return ready;
  ready = new Promise((resolve, reject) => {
    if (window.YT?.Player) return resolve(window.YT);
    const before = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      before?.();
      resolve(window.YT);
    };
    const s = document.createElement("script");
    s.src = "https://www.youtube.com/iframe_api";
    s.onerror = () => {
      ready = null;
      reject(new Error("YouTube didn't load. Check your connection."));
    };
    document.head.append(s);
  });
  return ready;
}

async function makePlayer() {
  if (player) return player;
  const YT = await loadApi();
  return new Promise((resolve) => {
    const p = new YT.Player($(".wv-player", win), {
      host: "https://www.youtube-nocookie.com",
      width: "100%",
      height: "100%",
      playerVars: { playsinline: 1, rel: 0, modestbranding: 1 },
      events: {
        onReady: () => resolve((player = p)),
        onStateChange: (e) => {
          playing = e.data === YT.PlayerState.PLAYING;
          if (playing && audio.playing()) pauseMusic();
          if (e.data === YT.PlayerState.ENDED) step(1, true);
        },
        onError: (e) => {
          const v = q.list[q.at];
          say(`Skipped “${v?.title ?? "that video"}”: ${REASON[e.data] ?? "YouTube couldn't play it"}.`);
          step(1, true);
        }
      }
    });
  });
}

async function playAt(i, { start = true } = {}) {
  if (i < 0 || i >= q.list.length) return;
  q.at = i;
  done = false;
  store.write();
  render();
  try {
    const p = await makePlayer();
    if (start) p.loadVideoById(q.list[i].id);
    else p.cueVideoById(q.list[i].id);
  } catch (e) {
    say(e.message);
  }
}

function step(by, auto = false) {
  const i = q.at + by;
  if (i >= 0 && i < q.list.length) return playAt(i);
  if (auto) {
    playing = false;
    done = true;
    say("That was the last video in the queue.");
  }
}

// Winamp starts playing: the video waits.
audio.media.addEventListener("play", () => {
  if (playing) player?.pauseVideo();
});

// ---------- adding ----------
async function titleOf(id) {
  try {
    const r = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}`);
    if (r.ok) return String((await r.json()).title || id).slice(0, 140);
  } catch {}
  return id;
}

async function add(text, where) {
  const id = videoId(text);
  if (!id) return say("That isn't a YouTube link. Try youtube.com/watch?v=… or youtu.be/…");
  const item = { id, title: id, by: ME.screenName };
  const at = where === "next" && q.at >= 0 ? q.at + 1 : q.list.length;
  q.list.splice(at, 0, item);
  // Start it at once when nothing was queued, or the queue had run out.
  const now = q.at < 0 || (done && at === q.at + 1);
  store.write();
  render();
  $(".wv-in", win).value = "";
  if (now) playAt(at);
  item.title = await titleOf(id);
  store.write();
  render();
  if (!now) say(`Queued “${item.title}”.`);
}

function act(name, li) {
  const i = li ? Number(li.dataset.i) : -1;
  switch (name) {
    case "play":
      return playAt(i);
    case "prev":
      return step(-1);
    case "next":
      return step(1);
    case "toggle":
      if (!player) return playAt(q.at >= 0 ? q.at : 0);
      return playing ? player.pauseVideo() : player.playVideo();
    case "clear":
      q.list = [];
      q.at = -1;
      player?.stopVideo();
      break;
    case "remove":
      q.list.splice(i, 1);
      if (i === q.at) {
        player?.stopVideo();
        q.at = Math.min(i, q.list.length - 1);
        if (q.list.length && playing) playAt(q.at);
      } else if (i < q.at) q.at--;
      break;
    case "up":
    case "down": {
      const j = name === "up" ? i - 1 : i + 1;
      [q.list[i], q.list[j]] = [q.list[j], q.list[i]];
      if (q.at === i) q.at = j;
      else if (q.at === j) q.at = i;
      break;
    }
  }
  store.write();
  render();
}

render();

/** Opens the video window, from Winamp or the menu. */
export function openVideo() {
  open(winBy(LABEL));
  $(".wv-in", win).focus({ preventScroll: true });
}

register({
  name: "winamp-video",
  owns: (l) => l === LABEL,
  open() {
    render();
    // Cue where you left off, without playing.
    if (!player && q.at >= 0) playAt(q.at, { start: false });
    else makePlayer().catch((e) => say(e.message));
  },
  close() {
    player?.stopVideo();
    playing = false;
  },
  click(event) {
    const b = event.target.closest("[data-v]");
    if (b) {
      act(b.dataset.v, b.closest("li[data-i]"));
      return true;
    }
    return Boolean(event.target.closest(".wv"));
  },
  submit(event) {
    event.preventDefault();
    add($(".wv-in", win).value, event.submitter?.value);
    return true;
  },
  key(event) {
    // Typing in the link box is just typing.
    return Boolean(event.target.closest(".wv-in"));
  }
});
