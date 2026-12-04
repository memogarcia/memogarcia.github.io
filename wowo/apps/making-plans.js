// The Plans window.
import { $, esc, toast, open, winBy } from "../desk.js";
import { on } from "../api/mock.js";
import { listPlans, getPlan, setRsvp, createPlan } from "../api/making.js";
import { person, FRIENDS } from "../api/people.js";
import { im } from "../talk.js";
import { bubble, guard } from "./making-util.js";

const LABEL = { yes: "Going", maybe: "Maybe", no: "Can't", wait: "Not yet" };
const state = { id: null, offs: [] };

const guestRow = (g) => {
  const p = person(g.screenName);
  const me = g.screenName === "june.bug";
  return `<div class="row${me ? " me" : ""}" data-who="${esc(g.screenName)}" ${me ? "" : 'role="button" tabindex="0"'}>${bubble(p)}<div class="txt"><span class="who">${esc(g.screenName)}</span></div><span class="rsvp ${g.rsvp}">${esc(g.note && g.rsvp === "wait" ? g.note : LABEL[g.rsvp])}</span></div>`;
};
const going = (plan) => plan.going.map(guestRow).join("");

function paint(win, plan, plans) {
  state.id = plan.id;
  $(".ttl", win).textContent = `Plans · ${plan.title}`;
  const options = plans
    .map(
      (p) =>
        `<option value="${esc(p.id)}"${p.id === plan.id ? " selected" : ""}>${esc(p.emoji)} ${esc(p.title)} · ${esc(p.dow)} ${p.day}</option>`
    )
    .join("");
  $(".plan", win).innerHTML = `
    <div class="plan-nav"><select class="field" aria-label="Choose a plan" data-act="pick">${options}</select><button type="button" class="btn" data-act="new">New plan</button></div>
    <div class="plan-head">
      <span class="cal"><b>${esc(plan.dow)}</b><span>${plan.day}</span></span>
      <div><div class="t1">${esc(plan.title)} ${esc(plan.emoji)}</div><div class="t2">${esc(plan.time)} · ${esc(plan.place)}</div></div>
    </div>
    <div class="map" role="button" tabindex="0" aria-label="map"><span class="road"></span><span class="park"></span><span class="pin">📍</span><small>${esc(plan.mapLabel)}</small></div>
    <div class="going">${going(plan)}</div>
    <div class="tie"><svg class="px"><use href="#px-note"/></svg><span>During the plan your away message says: <b>${esc(plan.awayMessage)}</b></span></div>`;
  $(".foot", win).innerHTML = ["no|Can't", "maybe|Maybe", "yes|I'm in"]
    .map((s) => {
      const [k, text] = s.split("|");
      return `<button type="button" class="btn${k === "yes" ? " go" : ""}${plan.mine === k ? " on" : ""}" data-rsvp="${k}" aria-pressed="${plan.mine === k}">${text}</button>`;
    })
    .join("");
}

async function show(win, id) {
  const [plans, plan] = await Promise.all([
    guard(win, listPlans()),
    guard(win, id ? getPlan(id) : listPlans().then((l) => getPlan(l[0].id)))
  ]);
  if (!plans || !plan) return;
  paint(win, plan, plans);
}

function newForm(win) {
  const days = Array.from({ length: 8 }, (_, i) => {
    const d = new Date(Date.now() + i * 86400000);
    const dow = d
      .toLocaleDateString("en-US", { weekday: "short" })
      .toUpperCase();
    return `<option value="${dow}|${d.getDate()}">${i === 0 ? "Today" : i === 1 ? "Tomorrow" : `${dow[0]}${dow.slice(1).toLowerCase()} ${d.getDate()}`}</option>`;
  }).join("");
  const chips = FRIENDS.slice(0, 7)
    .map(
      (n) =>
        `<label class="chip-pick"><input type="checkbox" name="invite" value="${esc(n)}"><span>${esc(person(n).emoji)} ${esc(n)}</span></label>`
    )
    .join("");
  $(".ttl", win).textContent = "Plans · new plan";
  $(".plan", win).innerHTML =
    `<form id="plan-form" class="plan-form" autocomplete="off">
    <label><span class="lbl">What is it?</span><input class="field" name="title" placeholder="skate sesh" maxlength="40" required></label>
    <div class="two"><label><span class="lbl">Day</span><select class="field" name="day">${days}</select></label>
    <label><span class="lbl">Time</span><input class="field" name="time" type="time" value="14:00"></label></div>
    <label><span class="lbl">Where?</span><input class="field" name="place" placeholder="Riverside skate park" maxlength="60"></label>
    <div><span class="lbl">Invite friends</span><div class="chips-pick">${chips}</div></div></form>`;
  $(".foot", win).innerHTML =
    `<button type="button" class="btn" data-act="cancel">Cancel</button><button type="submit" form="plan-form" class="btn go">Make plan</button>`;
  $("input[name=title]", win).focus();
}

const clock = (hhmm) => {
  const [h, m] = hhmm.split(":").map(Number);
  return Number.isNaN(h)
    ? ""
    : `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
};

async function answer(win, rsvp) {
  const plan = await guard(win, setRsvp(state.id, rsvp));
  if (!plan) return;
  const plans = await guard(win, listPlans());
  if (plans) paint(win, plan, plans);
  if (rsvp === "yes")
    toast(
      `You're in. During the plan your away message says <b>${esc(plan.awayMessage)}</b>`
    );
  else if (rsvp === "no") toast("Got it. They will see you can't make it.");
}

export const plans = {
  mount(win) {
    // os.js swallows Escape before apps see it, so listen here.
    win.addEventListener(
      "keydown",
      (e) => e.key === "Escape" && $(".plan-form", win) && show(win, state.id)
    );
  },
  open(win) {
    show(win, state.id);
    state.offs.push(
      on("plans.rsvp", async (e) => {
        if (e.planId !== state.id) return;
        const plan = await guard(win, getPlan(state.id));
        if (!plan || $(".plan-form", win)) return;
        const list = $(".going", win);
        list.innerHTML = going(plan);
        $(`.row[data-who="${CSS.escape(e.screenName)}"]`, list)?.classList.add(
          "flash"
        );
      })
    );
  },
  close() {
    for (const off of state.offs.splice(0)) off();
  },
  click(event, win) {
    const t = event.target;
    const act = t.closest("[data-act]")?.dataset.act;
    if (act === "new") return (newForm(win), true);
    if (act === "cancel") return (show(win, state.id), true);
    const rsvp = t.closest("[data-rsvp]");
    if (rsvp) return (answer(win, rsvp.dataset.rsvp), true);
    if (t.closest(".map")) return (toast("Opens in your maps app"), true);
    const row = t.closest(".going .row[data-who]");
    if (row && !row.classList.contains("me"))
      return (im(row.dataset.who), true);
    if (t.closest("a.x")) return false;
    return Boolean(t.closest("select, input, label, .plan-form"));
  },
  submit(event, win) {
    event.preventDefault();
    const f = new FormData(event.target);
    const [dow, day] = String(f.get("day")).split("|");
    const draft = {
      title: f.get("title"),
      dow,
      day: Number(day),
      time: clock(String(f.get("time"))),
      place: f.get("place"),
      invite: f.getAll("invite")
    };
    guard(win, createPlan(draft)).then(async (plan) => {
      if (!plan) return;
      const list = await guard(win, listPlans());
      if (list) paint(win, plan, list);
      toast(`<b>${esc(plan.title)}</b> is on. Invites sent.`);
    });
    return true;
  },
  key(event, win) {
    if (event.key === "Enter" && event.target.matches("[role=button]"))
      return (event.target.click(), true);
    return false;
  },
  input(event, win) {
    if (event.target.dataset.act === "pick") show(win, event.target.value);
  }
};

/** Opens Plans on the plan with this title. Boards call it for ticket pins. */
export async function openPlanByTitle(title) {
  const win = winBy("Plans");
  const list = await listPlans();
  const found = list.find((p) => p.title === title);
  if (found) state.id = found.id;
  const shown = !win.hidden;
  open(win);
  if (shown) show(win, state.id);
}
