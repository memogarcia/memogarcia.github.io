// Plans and Boards: the client for the making part of the wowo server.
// The App maker and Pin it live in making-apps.js.
//
// Owner: the making app.
import { ME, reply, fail, emit, newId, now } from "./mock.js";

export { ME, reply, fail, emit, newId, now };

/** Runs `fn` later, as the server would. Never keeps a Node process alive. */
export function later(ms, fn) {
  const timer = setTimeout(fn, ms);
  timer.unref?.();
}

// ---------- plans ----------
/**
 * @typedef {{ screenName: string, rsvp: "yes"|"maybe"|"no"|"wait", note: string|null }} Guest
 * @typedef {{ id: string, title: string, emoji: string, dow: string, day: number, time: string,
 *   place: string, mapLabel: string, going: Guest[], mine: "yes"|"maybe"|"no"|null,
 *   awayMessage: string }} Plan
 */
const PLANS = [
  {
    id: "plan_skate",
    title: "skate sesh",
    emoji: "🛹",
    dow: "SAT",
    day: 15,
    time: "2:00 PM",
    place: "Riverside skate park",
    mapLabel: "RIVERSIDE · 12 MIN BY BUS",
    going: [
      { screenName: "kai_skates", rsvp: "yes", note: null },
      { screenName: "noorlights", rsvp: "maybe", note: null },
      { screenName: "ana_banana", rsvp: "wait", note: "Sees it at 7" }
    ],
    mine: null,
    awayMessage: "at the skate park 🛹 back ~5"
  },
  {
    id: "plan_movie",
    title: "movie night",
    emoji: "🍿",
    dow: "FRI",
    day: 21,
    time: "7:30 PM",
    place: "June's place",
    mapLabel: "HOME · 4 MIN WALK",
    going: [
      { screenName: "noorlights", rsvp: "yes", note: null },
      { screenName: "mochi.exe", rsvp: "wait", note: null }
    ],
    mine: null,
    awayMessage: "movie night 🍿 back after 10"
  },
  {
    id: "plan_crag",
    title: "trip to the crag",
    emoji: "🧗",
    dow: "SAT",
    day: 22,
    time: "8:00 AM",
    place: "Bus 14 to the crag",
    mapLabel: "THE CRAG · 40 MIN BY BUS",
    going: [
      { screenName: "kai_skates", rsvp: "yes", note: null },
      { screenName: "noorlights", rsvp: "yes", note: null }
    ],
    mine: null,
    awayMessage: "at the crag 🧗 back around 6"
  }
];
const watched = new Set();

const planCopy = (plan) => ({
  ...plan,
  going: [
    ...(plan.mine
      ? [{ screenName: ME.screenName, rsvp: plan.mine, note: null }]
      : []),
    ...plan.going
  ]
});
const findPlan = (id) => PLANS.find((p) => p.id === id);
const missingPlan = (id) => fail(404, "not_found", `There is no plan ${id}.`);

function guestReplies(plan) {
  // Friends answer over time, like people do. Each timer changes server state, then pushes.
  const answer = (name, rsvp, note, ms) =>
    later(ms, () => {
      const guest = plan.going.find((g) => g.screenName === name);
      if (!guest || guest.rsvp === rsvp) return;
      guest.rsvp = rsvp;
      guest.note = note;
      emit("plans.rsvp", { planId: plan.id, screenName: name, rsvp, note });
    });
  if (plan.id === "plan_skate") {
    answer("ana_banana", "yes", "Coming after practice", 14000);
    answer("noorlights", "yes", null, 32000);
  } else {
    plan.going
      .filter((g) => g.rsvp === "wait")
      .slice(0, 2)
      .forEach((g, i) =>
        answer(g.screenName, i ? "maybe" : "yes", null, 7000 + i * 9000)
      );
  }
}

/**
 * Plans June is invited to or made, soonest first.
 * @endpoint GET /api/plans → { id, title, emoji, dow, day, time, mine }[]
 */
export function listPlans() {
  return reply(
    PLANS.map(({ id, title, emoji, dow, day, time, mine }) => ({
      id,
      title,
      emoji,
      dow,
      day,
      time,
      mine
    }))
  );
}

/**
 * One plan with who is going. Friends may answer while it is open (push "plans.rsvp").
 * @endpoint GET /api/plans/{id} → Plan | 404 not_found
 */
export function getPlan(id) {
  const plan = findPlan(id);
  if (!plan) return missingPlan(id);
  if (!watched.has(id)) {
    watched.add(id);
    guestReplies(plan);
  }
  return reply(planCopy(plan));
}

/**
 * June's answer. "yes" also sets the away message that shows during the plan.
 * @endpoint PUT /api/plans/{id}/rsvp { rsvp: "yes"|"maybe"|"no" } → Plan | 404 not_found | 400 bad_rsvp
 */
export function setRsvp(id, rsvp) {
  const plan = findPlan(id);
  if (!plan) return missingPlan(id);
  if (!["yes", "maybe", "no"].includes(rsvp))
    return fail(400, "bad_rsvp", "Pick I'm in, Maybe or Can't.");
  plan.mine = rsvp;
  return reply(planCopy(plan));
}

/**
 * Makes a plan and invites friends. They answer later (push "plans.rsvp").
 * @endpoint POST /api/plans { title, dow, day, time, place, invite: string[] } → Plan | 400 invalid
 */
export function createPlan({ title, dow, day, time, place, invite = [] } = {}) {
  const name = String(title ?? "").trim();
  if (!name) return fail(400, "invalid", "Give your plan a name.");
  const where = String(place ?? "").trim() || "Somewhere nice";
  const plan = {
    id: newId("plan"),
    title: name,
    emoji: "📅",
    dow: String(dow ?? "SAT").toUpperCase(),
    day: Number(day) || 1,
    time: String(time ?? "").trim() || "Anytime",
    place: where,
    mapLabel: `${where.toUpperCase()} · NEAR YOU`,
    going: invite.map((screenName) => ({
      screenName,
      rsvp: "wait",
      note: null
    })),
    mine: "yes",
    awayMessage: `at ${where} back soon`
  };
  PLANS.unshift(plan);
  watched.add(plan.id);
  guestReplies(plan);
  return reply(planCopy(plan));
}
