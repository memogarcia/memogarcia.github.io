// The Video chat window: ring, connect (or no answer), timer, Mute, Camera,
// Share screen, Hang up, Call again.
import { $, winBy, open, toast, esc } from "../desk.js";
import { im } from "../talk.js";
import * as api from "../api/media.js";

const LABEL = "Video chat with noorlights";
const pad = (n) => String(n).padStart(2, "0");
const clock = (s) => `${pad(Math.floor(s / 60))}:${pad(Math.floor(s % 60))}`;
// phase: idle | calling | live | away | ended
const s = { target: "noorlights", phase: "idle", call: null, secs: 0, timer: 0, token: 0, who: null, away: "" };

const stopTimer = () => {
  clearInterval(s.timer);
  s.timer = 0;
};

function paint(win) {
  const name = s.who?.screenName ?? s.target;
  const live = s.phase === "live";
  $(".ttl", win).textContent = `Video chat · ${name}`;
  $(".vc", win).dataset.phase = s.phase;
  $(".vc .tagname", win).textContent = name.toUpperCase();
  const rec = $(".vc .rec", win);
  rec.lastChild.textContent =
    s.phase === "calling"
      ? `CALLING ${name.toUpperCase()}…`
      : live
        ? `BOTH HERE · ${clock(s.secs)}`
        : s.phase === "ended"
          ? `CALL ENDED · ${clock(s.secs)}`
          : "NO ANSWER";
  const msg = $(".vc .vmsg", win);
  msg.hidden = live || s.phase === "calling";
  msg.innerHTML =
    s.phase === "away"
      ? `<b>${esc(name)} is ${s.who?.status === "off" ? "signed off" : "away"}${s.away ? `: ${esc(s.away)}` : ""}</b><span>Send an IM instead. They will see it when they are back.</span>`
      : s.phase === "ended"
        ? `<b>Call ended</b><span>${clock(s.secs)} with ${esc(name)}</span>`
        : "";
  const m = $("[data-act=mute]", win);
  const cam = $("[data-act=camera]", win);
  const sh = $("[data-act=share]", win);
  m.textContent = s.call?.muted ? "Unmute" : "Mute";
  m.classList.toggle("on", Boolean(s.call?.muted));
  cam.classList.toggle("on", s.call?.camera === false);
  $(".vc .self", win).classList.toggle("off", s.call?.camera === false);
  sh.textContent = s.call?.sharing ? "Stop sharing" : "Share screen";
  sh.classList.toggle("on", Boolean(s.call?.sharing));
  $(".vc", win).classList.toggle("sharing", Boolean(s.call?.sharing));
  for (const b of [m, cam, sh]) b.hidden = !live;
  $("[data-act=hang]", win).hidden = !(live || s.phase === "calling");
  $("[data-act=again]", win).hidden = !(s.phase === "away" || s.phase === "ended");
  $("[data-act=im]", win).hidden = !(s.phase === "away" || s.phase === "ended");
}

function ensureParts(win) {
  if ($(".vmsg", win)) return;
  $(".vc", win).insertAdjacentHTML("beforeend", `<div class="vmsg" hidden role="status"></div>`);
  $(".callbar", win).innerHTML =
    `<button type="button" class="btn" data-act="mute">Mute</button><button type="button" class="btn" data-act="camera">Camera</button><button type="button" class="btn" data-act="share">Share screen</button><button type="button" class="btn stop" data-act="hang">Hang up</button><button type="button" class="btn go" data-act="again" hidden>Call again</button><button type="button" class="btn" data-act="im" hidden>Send an IM</button>`;
}

async function begin(win) {
  ensureParts(win);
  const token = ++s.token;
  if (s.call) await hang(win, { quiet: true });
  stopTimer();
  Object.assign(s, { phase: "calling", call: null, secs: 0, who: null, away: "" });
  paint(win);
  try {
    const result = await api.placeCall(s.target);
    if (token !== s.token) {
      if (result.answered) api.hangUp(result.id).catch(() => {});
      return;
    }
    s.who = result.with;
    if (!result.answered) {
      s.phase = "away";
      s.away = result.away ?? "";
      return paint(win);
    }
    s.phase = "live";
    s.call = { id: result.id, muted: false, camera: true, sharing: false };
    paint(win);
    s.timer = setInterval(() => {
      s.secs += 1;
      $(".vc .rec", win).lastChild.textContent = `BOTH HERE · ${clock(s.secs)}`;
    }, 1000);
  } catch (error) {
    if (token !== s.token) return;
    s.phase = "away";
    s.away = "";
    s.who = null;
    paint(win);
    $(".vc .vmsg", win).innerHTML =
      `<b>${esc(error?.message || "The call did not go through.")}</b><span>Try again in a moment.</span>`;
  }
}

async function hang(win, { quiet = false } = {}) {
  stopTimer();
  const call = s.call;
  if (!call) {
    if (s.phase === "calling") {
      s.token++;
      s.phase = "ended";
      paint(win);
    }
    return;
  }
  s.call = null;
  s.phase = "ended";
  if (!quiet) paint(win);
  try {
    const done = await api.hangUp(call.id);
    s.secs = done.seconds;
    if (!quiet) toast(`Call with <b>${esc(done.with)}</b> ended · ${clock(done.seconds)}`);
  } catch {
    /* already ended */
  }
  if (!quiet && win.isConnected && !win.hidden) paint(win);
}

async function change(win, patch) {
  if (!s.call) return;
  Object.assign(s.call, patch);
  paint(win);
  try {
    await api.updateCall(s.call.id, patch);
  } catch (error) {
    toast(esc(error?.message || "The call has ended."));
  }
}

/** Opens Video chat and calls this person. Other apps call it. */
export function startCall(screenName) {
  const win = winBy(LABEL);
  if (!win) return;
  s.target = screenName;
  const wasHidden = win.hidden;
  open(win);
  if (!wasHidden) begin(win);
}

export const video = {
  open(win) {
    if (!s.target) s.target = "noorlights";
    begin(win);
  },
  close(win) {
    s.token++;
    if (s.call || s.phase === "calling") hang(win, { quiet: false });
    s.phase = "idle";
    s.target = "noorlights";
  },
  click(event, win) {
    const act = event.target.closest("[data-act]")?.dataset.act;
    if (!act) return false;
    if (act === "mute") change(win, { muted: !s.call?.muted });
    else if (act === "camera") change(win, { camera: s.call?.camera === false });
    else if (act === "share") change(win, { sharing: !s.call?.sharing });
    else if (act === "hang") hang(win);
    else if (act === "again") begin(win);
    else if (act === "im") im(s.who?.screenName ?? s.target);
    else return false;
    return true;
  }
};
