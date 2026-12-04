// Draws a page document as HTML. The editor draws it with edit handles
// ("edit" mode), visitors see it plain ("view" mode). Every string from the
// page is escaped here; nothing a page says is ever parsed as HTML.
import { esc } from "../desk.js";
import { person } from "../api/people.js";
import { cssReport } from "../api/pages.js";
import { KINDS, TILE, TUNES } from "./pages-model.js";

// The page styles live in their own file; load them once.
if (!document.querySelector("link[data-pages-page]")) {
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = new URL("./pages-page.css", import.meta.url).href;
  link.dataset.pagesPage = "";
  document.head.append(link);
}

export const dayOf = (iso) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("en-US", { month: "short", day: "numeric" }).toUpperCase();
};

// ---------- text ----------
const URL_RE = /(https?:\/\/[^\s<>"']+[^\s<>"'.,!?;:)\]])/g;
const safeHref = (url) => /^https?:\/\/[^\s<>"']+$/.test(url);
const link = (url, label) =>
  safeHref(url) ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer nofollow ugc">${esc(label ?? url)}</a>` : esc(label ?? url);

function inline(text) {
  return text
    .split(URL_RE)
    .map((part, i) => {
      if (i % 2) return link(part);
      return esc(part)
        .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
        .replace(/__(.+?)__/g, "<u>$1</u>")
        .replace(/~~(.+?)~~/g, "<s>$1</s>")
        .replace(/(^|[^*\w])\*(?!\s)(.+?)\*(?!\w)/g, "$1<i>$2</i>");
    })
    .join("");
}

/** Rich text: **bold**, *italic*, __underline__, ~~strike~~, "- " lists, "# " headings, https links. */
export function rich(text) {
  const out = [];
  let list = [];
  const flush = () => {
    if (list.length) out.push(`<ul>${list.join("")}</ul>`);
    list = [];
  };
  for (const line of String(text ?? "").split("\n")) {
    const item = line.match(/^\s*[-*•]\s+(.*)$/);
    if (item) {
      list.push(`<li>${inline(item[1])}</li>`);
      continue;
    }
    flush();
    const head = line.match(/^#\s+(.*)$/);
    if (head) out.push(`<h4>${inline(head[1])}</h4>`);
    else if (line.trim()) out.push(`<p>${inline(line)}</p>`);
    else out.push(`<p class="gap"></p>`);
  }
  flush();
  return out.join("");
}

const lines = (text) =>
  String(text ?? "")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

function linksHtml(body) {
  const items = lines(body).map((l) => {
    const url = l.match(URL_RE)?.[0];
    if (!url) return `<li>${esc(l)}</li>`;
    const label = l.replace(url, "").replace(/[\s:·|–-]+$/, "").trim();
    return `<li>${link(url, label || url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, ""))}</li>`;
  });
  return items.length ? `<ul class="pg-linklist">${items.join("")}</ul>` : `<p class="empty">No links yet.</p>`;
}

function friendsHtml(body) {
  const names = lines(body).slice(0, 8);
  if (!names.length) return `<p class="empty">No top friends yet.</p>`;
  return `<ol class="pg-fr">${names
    .map((n, i) => {
      const p = person(n);
      return `<li><a href="#visit" data-visit="${esc(n)}" title="Visit ${esc(n)}"><span class="bi l ${esc(p.color)}">${esc(p.emoji)}</span><span class="nm">${esc(n)}</span><span class="rank">#${i + 1}</span></a></li>`;
    })
    .join("")}</ol>`;
}

function counterHtml(body, visits) {
  const start = Math.max(0, Number.parseInt(String(body).replace(/\D/g, ""), 10) || 0);
  const digits = String(Math.min(start + (visits || 0), 99999999)).padStart(6, "0");
  return `<div class="pg-odo" aria-label="${Number(digits)} visitors">${[...digits].map((d) => `<span>${d}</span>`).join("")}</div><small class="pg-sub">visitors · counted on this computer</small>`;
}

function photosHtml(photos, mode) {
  if (!photos?.length) return `<p class="empty">No photos yet.${mode === "edit" ? " Add some in the Photos app." : ""}</p>`;
  return `<div class="pg-roll">${photos
    .slice(0, 6)
    .map((p, i) => {
      const img = p.thumbUrl ? `<img src="${esc(p.thumbUrl)}" alt="" loading="lazy" draggable="false">` : "";
      return `<button type="button" class="pg-ph" data-photo="${i}" data-tone="${Number(p.tone) % 4 || 0}" title="${esc(p.title)}" aria-label="${esc(p.title)}">${img}</button>`;
    })
    .join("")}</div>`;
}

function ringsHtml(rings, source) {
  if (!rings?.length) return `<p class="empty">No rings yet. Join a ring room to show it here.</p>`;
  return rings
    .map((r) => {
      const hop = (dir, name, label) =>
        source === "api" && name ? `<a href="#ring" data-ring="${dir}" data-name="${esc(name)}" title="${esc(name)}">${label}</a>` : `<span>${label}</span>`;
      const mid = r.roomId
        ? `<a href="#ring" data-ring="room" data-room="${esc(r.roomId)}"><b>${esc(r.name.toUpperCase())}</b> · ${Number(r.count) || 0} PAGES</a>`
        : `<span><b>${esc(r.name.toUpperCase())}</b></span>`;
      return `<div class="ring pg-ring">${hop("prev", r.prev, "◂ PREV")}${mid}${hop("next", r.next, "NEXT ▸")}</div>`;
    })
    .join("");
}

export function entryHtml(e) {
  return `<li class="${e.pending ? "pending" : ""}"><span class="when">${dayOf(e.at)}</span><span class="n ${esc(e.color || "c-blue")}">${esc(e.from)}</span> ${esc(e.text)}</li>`;
}

function guestbookHtml(doc, ctx) {
  const list = ctx.guestbook ?? [];
  const shown = list.slice(0, ctx.mode === "edit" ? 5 : 30);
  const entries = shown.length ? `<ul class="gb">${shown.map(entryHtml).join("")}</ul>` : "";
  const more = list.length > shown.length ? `<small class="pg-sub">and ${list.length - shown.length} more</small>` : "";
  if (ctx.mode === "edit")
    return entries + more || `<p class="empty">No entries yet. Publish, share your link, and friends can sign it.</p>`;
  const empty = list.length ? "" : `<p class="empty">No entries yet. Be the first.</p>`;
  if (ctx.source === "mine")
    return `${entries}${more}${empty}<div class="gb-sign"><input class="field" disabled placeholder="Visitors sign here" aria-label="Guestbook entry"><button type="button" class="btn grape" disabled>Sign</button></div>`;
  const shared = ctx.source === "shared";
  return `${entries}${more}${empty}<div class="gb-sign"><input class="field" placeholder="Write in the guestbook" aria-label="Guestbook entry" maxlength="300" autocomplete="off"><button type="button" class="btn grape" data-act="sign">${shared ? "Make reply link" : "Sign"}</button></div>${
    shared ? `<p class="pg-sub">No server keeps this page, so signing makes a reply link to send to ${esc(doc.name)}.</p>` : ""
  }<div class="gb-err" role="alert" hidden></div><div class="gb-reply" hidden></div>`;
}

// ---------- blocks ----------
const editable = (field, text, ph, tag = "div", cls = "") =>
  `<${tag} class="${cls}" contenteditable="plaintext-only" spellcheck="${field === "body"}" data-edit="${field}" data-ph="${esc(ph)}">${esc(text)}</${tag}>`;

function bodyHtml(b, doc, ctx) {
  const edit = ctx.mode === "edit";
  switch (b.type) {
    case "photos":
      return photosHtml(ctx.photos, ctx.mode);
    case "guestbook":
      return guestbookHtml(doc, ctx);
    case "rings":
      return ringsHtml(ctx.rings, ctx.source);
    case "nowplaying": {
      const music = ctx.music ? `♫ ${ctx.music}` : "Nothing playing.";
      if (edit) return editable("body", b.body, ctx.music ? `${music} (from Music)` : "What is stuck in your head?", "p", "pg-edit pg-np");
      return `<p class="pg-np">${b.body ? `♫ ${esc(b.body)}` : esc(music)}</p>`;
    }
    case "marquee": {
      const cls = `pg-marq v-${esc(b.variant || "scroll")}`;
      if (edit) return `<div class="${cls} still">${editable("body", b.body, "Your scrolling words", "span", "pg-edit")}</div>`;
      return `<div class="${cls}"><span>${esc(b.body)}</span></div>`;
    }
    case "counter":
      return edit
        ? `<div class="pg-odo-edit">Starts at ${editable("body", b.body, "0", "span", "pg-edit")}</div>${counterHtml(b.body, ctx.visits)}`
        : counterHtml(b.body, ctx.visits);
  }
  if (edit) return editable("body", b.body, "Write something", "div", "pg-edit");
  if (b.type === "links") return linksHtml(b.body);
  if (b.type === "friends") return friendsHtml(b.body);
  if (b.type === "favorites") {
    const items = lines(b.body);
    return items.length ? `<ul class="pg-favs">${items.map((l) => `<li>${inline(l)}</li>`).join("")}</ul>` : "";
  }
  if (b.type === "quote") return `<blockquote class="pg-q">${rich(b.body)}</blockquote>`;
  return `<div class="pg-rich">${rich(b.body)}</div>`;
}

function toolsHtml(b) {
  const btn = (tool, label, aria = label) => `<button type="button" data-tool="${tool}" aria-label="${esc(aria)}" title="${esc(aria)}">${label}</button>`;
  return `<div class="pg-tools" role="toolbar" aria-label="Block tools"><span class="pg-grip" title="Drag to move">⋮⋮</span>${btn("up", "↑", "Move up")}${btn("down", "↓", "Move down")}${btn(
    "half",
    b.half ? "Wide" : "Half",
    b.half ? "Make it full width" : "Make it half width"
  )}${b.type === "marquee" ? btn("style", `Style: ${b.variant || "scroll"}`, "Change the style") : ""}${b.type === "nowplaying" ? btn("music", "Use Music", "Copy the song from Music") : ""}${btn(
    "hide",
    b.hidden ? "Show" : "Hide",
    b.hidden ? "Show this block" : "Hide this block"
  )}${btn("remove", "✕", "Remove this block")}</div>`;
}

function blockHtml(b, doc, ctx) {
  const edit = ctx.mode === "edit";
  if (b.hidden && !edit) return "";
  const cls = `pg-blk pg-${b.type}${b.half ? " half" : ""}${b.hidden ? " hid" : ""}${edit && b.id === ctx.sel ? " sel" : ""}`;
  const title = edit
    ? editable("title", b.title, "Title", "h3")
    : b.title.trim()
      ? `<h3>${esc(b.title)}</h3>`
      : "";
  const hint = edit && KINDS[b.type]?.hint ? `<small class="pg-hint">${esc(KINDS[b.type].hint)}</small>` : "";
  return `<section class="${cls}" data-id="${esc(b.id)}">${edit ? toolsHtml(b) : ""}${title}${bodyHtml(b, doc, ctx)}${hint}</section>`;
}

// ---------- the page ----------
function statusHtml(ctx) {
  if (ctx.source === "shared") return `<span>🔗 a page from a link</span>`;
  if (ctx.status === "away") return `<span><svg class="px"><use href="#px-note"/></svg>away${ctx.away ? `: ${esc(ctx.away)}` : ""}</span>`;
  if (ctx.status === "here" || ctx.source === "mine") return `<span><span class="dot"></span>here</span>`;
  return `<span>signed off</span>`;
}

/**
 * The page as HTML.
 * ctx: { mode: "edit"|"view", source: "mine"|"api"|"shared", sel, photos, rings, guestbook, music, status, away, visits }
 */
export function pageHtml(doc, ctx) {
  const edit = ctx.mode === "edit";
  const mood = edit ? editable("mood", doc.mood, "how you feel", "span", "pg-mood") : doc.mood ? `<span class="pg-mood">${esc(doc.mood)}</span>` : "";
  const music =
    doc.look.music !== "off"
      ? `<button type="button" class="pg-play" data-act="music" aria-pressed="false">▶ page music: ${esc(TUNES[doc.look.music])}</button>`
      : "";
  const blocks = doc.blocks.map((b) => blockHtml(b, doc, ctx)).join("");
  const empty = doc.blocks.length ? "" : `<p class="empty pg-none">${edit ? "This page is empty. Add a block from the left." : "Nothing here yet."}</p>`;
  const foot = edit
    ? ""
    : `<footer class="pg-foot">made on wowo${ctx.source === "shared" ? ` · <button type="button" class="btn go" data-act="own">Make my own</button>` : ""}</footer>`;
  return `<article class="pg f-${esc(doc.look.font)}${edit ? " editing" : ""}" style="--accent:${esc(doc.look.accent)}">
<header class="pg-head"><span class="bi xl ${esc(doc.color)}">${esc(doc.emoji)}</span><div><div class="pg-name">${esc(doc.name)}</div><div class="pg-meta">${statusHtml(ctx)}${
    mood || edit ? `<span>mood: ${mood}</span>` : ""
  }${music}</div></div></header>
<div class="pg-grid">${blocks}${empty}</div>${foot}</article>`;
}

/** The background for the area around the page. */
export function backdrop(look) {
  if (look.bg === "color") return look.color;
  if (look.bg === "image" && look.image)
    return `${look.color} url("${look.image}") ${look.tile ? "repeat" : "center / cover no-repeat"}`;
  return TILE[look.bg] ?? TILE.sky;
}

// Old class names from the first editor still work in saved CSS.
const RENAME = [
  [/\.(mp|hp)-name(?![\w-])/g, ".pg-name"],
  [/\.(mp|hp)-meta(?![\w-])/g, ".pg-meta"],
  [/\.(mp|hp)-head(?![\w-])/g, ".pg-head"],
  [/\.mp-blk(?![\w-])|\.hp-box(?![\w-])/g, ".pg-blk"],
  [/\.(mp|hp)(?![\w-])/g, ".pg"]
];

/** Cleans page CSS and prefixes every selector with `root`, so it only reaches that page. */
export function scopedCss(css, root) {
  const report = cssReport(css);
  const text = report.css.replace(/([^{}@]+)\{([^{}]*)\}/g, (_, sels, body) => {
    const list = sels.split(",").map((s) => {
      let t = s.trim();
      for (const [from, to] of RENAME) t = t.replace(from, to);
      if (t === "*") return `${root}, ${root} *`;
      if (/^(html|body|:root|\.pg)(?![\w-])/.test(t)) return t.replace(/^(html|body|:root|\.pg)/, root);
      return `${root} ${t}`;
    });
    return `${list.join(", ")} {${body}}`;
  });
  return { css: text, dropped: report.dropped };
}

/**
 * Draws `doc` into a scrolling area. `label` is the window's aria-label: the
 * page CSS is scoped to that window's page. Returns what the CSS left out.
 */
export function paintPage(area, doc, ctx, label) {
  area.innerHTML = `<style data-pg></style>${pageHtml(doc, ctx)}`;
  return restyle(area, doc, label);
}

/** Re-applies the look (background, font, accent, CSS) without redrawing. */
export function restyle(area, doc, label) {
  area.style.background = backdrop(doc.look);
  area.dataset.trail = doc.look.trail;
  const page = area.querySelector(".pg");
  if (page) {
    page.className = page.className.replace(/\bf-\w+/, `f-${doc.look.font}`);
    page.style.setProperty("--accent", doc.look.accent);
  }
  const { css, dropped } = scopedCss(doc.css, `#desk .win[aria-label="${label}"] .pg`);
  const style = area.querySelector("style[data-pg]");
  if (style) style.textContent = css;
  return dropped;
}
