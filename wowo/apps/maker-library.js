// The App maker's side panels and windows: My apps (new, open, rename, copy,
// delete), the Share panel, a shared app arriving by link, and running an
// app in its own small window.
import { $, desk, login, toasts, esc, open, toast } from "../desk.js";
import { listApps, createApp, duplicateApp, renameApp, deleteApp, importApp } from "../api/making-apps.js";
import { shareLink, decodeApp, takeShared } from "./maker-share.js";
import { run } from "./maker-run.js";
import { guard, say } from "./making-util.js";

const when = (iso) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const today = new Date().toDateString() === d.toDateString();
  return today
    ? d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })
    : d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
};

// ---------- the sheet: one panel over the editor ----------
export function closeSheet(win) {
  const sheet = $(".mk-sheet", win);
  sheet.hidden = true;
  sheet.innerHTML = "";
}
function showSheet(win, html) {
  const sheet = $(".mk-sheet", win);
  sheet.innerHTML = `<div class="mk-card" role="dialog" aria-modal="false">${html}<button type="button" class="btn mk-close" data-sheet="close" aria-label="Close">✕</button></div>`;
  sheet.hidden = false;
  $("button:not(.mk-close), input", sheet)?.focus({ preventScroll: true });
}

/** My apps: every app saved in this browser. */
export async function showApps(win, currentId) {
  const data = await guard(win, listApps());
  if (!data) return;
  const rows = data.apps
    .map(
      (a) => `<li data-app-id="${esc(a.id)}"${a.id === currentId ? ' class="on"' : ""}>
        <span class="mk-em">${esc(a.emoji)}</span>
        <span class="mk-nm"><b>${esc(a.name)}</b><small>${a.parts} part${a.parts === 1 ? "" : "s"} · ${esc(when(a.updated))}</small></span>
        <span class="mk-acts">
          <button type="button" class="btn go" data-sheet="open">Open</button>
          <button type="button" class="btn" data-sheet="rename">Rename</button>
          <button type="button" class="btn" data-sheet="dup">Copy</button>
          <button type="button" class="btn stop" data-sheet="del">Delete</button>
        </span></li>`
    )
    .join("");
  showSheet(
    win,
    `<h2>📂 My apps</h2>
    <div class="mk-row"><button type="button" class="btn go" data-sheet="new-blank">＋ New blank app</button><button type="button" class="btn" data-sheet="new-poll">🍿 Start from the movie night poll</button></div>
    <ul class="mk-apps">${rows || "<li>No apps yet.</li>"}</ul>
    <p class="mk-tip">Apps are saved in this browser. Share one to send it to a friend.</p>`
  );
}

/**
 * Handles a click inside the sheet. `ctx` has the current app id and
 * `openApp(id)` / `forget(id)` from the editor. Returns true when handled.
 */
export async function sheetClick(event, win, ctx) {
  const btn = event.target.closest("[data-sheet]");
  if (!btn) return Boolean(event.target.closest(".mk-sheet"));
  const act = btn.dataset.sheet;
  const row = btn.closest("[data-app-id]");
  const id = row?.dataset.appId;
  if (act === "close") return closeSheet(win), true;
  if (act === "new-blank" || act === "new-poll") {
    const app = await guard(win, createApp(act === "new-poll" ? "poll" : "blank"));
    if (app) (closeSheet(win), ctx.openApp(app.id));
    return true;
  }
  if (act === "open") return (closeSheet(win), ctx.openApp(id)), true;
  if (act === "dup") {
    await ctx.flush();
    const app = await guard(win, duplicateApp(id));
    if (app) showApps(win, ctx.currentId());
    return true;
  }
  if (act === "rename") {
    const name = $(".mk-nm b", row);
    row.querySelector(".mk-acts").innerHTML =
      `<button type="button" class="btn go" data-sheet="rename-ok">Save</button><button type="button" class="btn" data-sheet="back">Cancel</button>`;
    name.outerHTML = `<input class="field" data-rename value="${esc(name.textContent)}" maxlength="40" aria-label="New name">`;
    $("[data-rename]", row).select();
    return true;
  }
  if (act === "rename-ok") {
    await ctx.flush();
    const app = await guard(win, renameApp(id, $("[data-rename]", row).value));
    if (!app) return true;
    if (id === ctx.currentId()) ctx.renamed(app.name);
    showApps(win, ctx.currentId());
    return true;
  }
  if (act === "del") {
    row.querySelector(".mk-acts").innerHTML =
      `<span class="mk-warn">Delete for good?</span><button type="button" class="btn stop" data-sheet="del-ok">Delete</button><button type="button" class="btn" data-sheet="back">Keep it</button>`;
    $("[data-sheet=back]", row).focus();
    return true;
  }
  if (act === "del-ok") {
    await ctx.flush();
    const ok = await guard(win, deleteApp(id));
    if (ok && id === ctx.currentId()) await ctx.forget();
    if (ok) showApps(win, ctx.currentId());
    return true;
  }
  if (act === "back") return showApps(win, ctx.currentId()), true;
  if (act === "copy-link") {
    const input = $("[data-link]", win);
    input.select();
    navigator.clipboard?.writeText(input.value).then(
      () => (btn.textContent = "Copied ✓"),
      () => (btn.textContent = "Press Ctrl+C")
    );
    return true;
  }
  if (act === "try") return openRunner(ctx.app()), true;
  return true;
}

/** The Share panel: the link, ready to copy. */
export async function showShare(win, app) {
  let link;
  try {
    link = await shareLink(app);
  } catch (error) {
    say(win, error.message);
    return;
  }
  showSheet(
    win,
    `<h2>🔗 Share “${esc(app.name)}”</h2>
    <p>Send this link to a friend. When they open it they get their own copy of your app to play with and change.</p>
    <div class="mk-row"><input class="field" data-link readonly value="${esc(link)}" aria-label="Share link"><button type="button" class="btn go" data-sheet="copy-link">Copy</button></div>
    <div class="mk-row"><button type="button" class="btn" data-sheet="try">▶ Try it in its own window</button></div>
    <p class="mk-tip">The whole app is inside the link. Nothing is uploaded. Votes and scores start fresh for each person.</p>`
  );
  $("[data-link]", win).select();
}

// ---------- an app in its own window ----------
let runners = 0;
/** Opens `app` running in a small window of its own. */
export function openRunner(app) {
  runners += 1;
  const win = document.createElement("section");
  win.className = "win c-orange mk-runner";
  win.dataset.temp = "1";
  win.hidden = true;
  win.setAttribute("aria-label", `App: ${app.name}`);
  win.setAttribute("style", `--x:${360 + (runners % 5) * 28}px;--y:${70 + (runners % 5) * 24}px;--w:330px;--z:20`);
  win.innerHTML = `<div class="bar"><span class="bi c-orange">${esc(app.emoji)}</span><span class="ttl">${esc(app.name)}</span><a class="x" href="#here">CLOSE</a></div><div class="mk-runwin"><div class="poll mk-stage"></div></div>`;
  toasts.before(win);
  const runner = run(app, $(".mk-stage", win));
  win.addEventListener("os:close", () => runner.stop(), { once: true });
  open(win);
  return win;
}

// ---------- a shared app arriving by link ----------
function onceSignedOn(fn) {
  const ready = () => !desk.hidden && login.hidden;
  if (ready()) return setTimeout(fn, 400);
  const watch = new MutationObserver(() => {
    if (!ready()) return;
    watch.disconnect();
    setTimeout(fn, 900);
  });
  watch.observe(desk, { attributes: true, attributeFilter: ["hidden"] });
  watch.observe(login, { attributes: true, attributeFilter: ["hidden"] });
}

/**
 * If the page opened with a share link, waits for sign on, opens the App
 * maker and offers the shared app. `ctx.openApp` opens the imported copy.
 */
export function offerShared(makerWin, ctx) {
  const data = takeShared();
  if (!data) return;
  const decoded = decodeApp(data).catch((error) => error);
  onceSignedOn(async () => {
    open(makerWin);
    const app = await decoded;
    if (app instanceof Error) return say(makerWin, app.message);
    const bar = $(".mk-banner", makerWin);
    bar.innerHTML = `<span>📨 Someone shared an app with you: <b>${esc(app.emoji)} ${esc(app.name)}</b></span>
      <button type="button" class="btn go" data-shared="open">Open shared app</button>
      <button type="button" class="btn" data-shared="run">▶ Run it</button>
      <button type="button" class="btn" data-shared="no">Not now</button>`;
    bar.hidden = false;
    bar.onclick = async (e) => {
      const act = e.target.closest("[data-shared]")?.dataset.shared;
      if (!act) return;
      if (act === "run") return openRunner(app);
      bar.hidden = true;
      if (act !== "open") return;
      const copy = await guard(makerWin, importApp(app));
      if (!copy) return;
      await ctx.openApp(copy.id);
      toast(`<b>${esc(copy.name)}</b> is in My apps now. Change anything you like!`);
    };
  });
}
