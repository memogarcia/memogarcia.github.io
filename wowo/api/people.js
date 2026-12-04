// People, friends, presence, IMs, away messages, sign on and off. Other api/
// files import `person` and `PEOPLE` from here to show names, faces and colors.
//
// Owner: the people app (friend list, IMs, away, sign on and off).
//
// The mock server also plays the other people: they sign on, go away, type
// and answer. The UI only renders data and listens to push events:
//   "presence.changed" { screenName, status, away, was }
//   "friends.changed"  { added }
//   "im.message"       { name, message }   a message from someone else
//   "im.typing"        { name, typing }
//   "me.missed"        { count }           while away, a message arrived
import { ME, reply, fail, emit, newId, now } from "./mock.js";

import {
  PEOPLE,
  FRIENDS,
  MOODS,
  timing,
  SEED,
  TALK,
  ANY,
  AWAYS,
  SAVED,
  ARRIVALS
} from "./people-data.js";

export { PEOPLE, FRIENDS, timing };

const pick = (list) => list[Math.floor(Math.random() * list.length)];
const between = ([min, max]) => min + Math.random() * (max - min);
const timers = new Set();
function later(fn, ms) {
  const timer = setTimeout(() => {
    timers.delete(timer);
    fn();
  }, ms);
  timer.unref?.();
  timers.add(timer);
  return timer;
}
function stopTimers() {
  for (const timer of timers) clearTimeout(timer);
  timers.clear();
}

const me = {
  on: false,
  status: "here",
  away: null,
  autoReply: true,
  sounds: true,
  signOffMessage: "sleeping 💤 talk tmrw"
};
let saved = [...SAVED];
let waited = 2;
let missed = [];
let pending = [];
let conversations = new Map();

function msg(from, text, kind = "msg", format = null) {
  return { id: newId("msg"), from, text, format, at: now(), kind };
}
function convOf(name) {
  if (!conversations.has(name))
    conversations.set(name, {
      name,
      messages: [],
      typing: false,
      autoSent: false,
      turn: 0,
      waits: 0
    });
  return conversations.get(name);
}
function seedKai() {
  const kai = {
    name: "kai_skates",
    typing: true,
    autoSent: false,
    turn: 0,
    waits: 0,
    messages: [
      msg("kai_skates", "JUNE. you're on!!"),
      msg(ME.screenName, "hiii :) just got home"),
      msg("kai_skates", "skate park later? noor's coming"),
      msg(ME.screenName, "can't, climbing at 6:30. tmrw?")
    ]
  };
  conversations.set("kai_skates", kai);
  const priya = convOf("priyaaa");
  priya.messages = [
    msg(ME.screenName, "call me when you're back??"),
    msg(null, "Your message waits. priyaaa sees it when they sign on.", "sys")
  ];
  priya.waits = 1;
}
seedKai();

function setPresence(screenName, status, away = null) {
  const p = PEOPLE[screenName];
  if (!p || (p.status === status && p.away === away)) return;
  const was = p.status;
  p.status = status;
  p.away = status === "here" ? null : (away ?? p.away);
  emit("presence.changed", { screenName, status, away: p.away, was });
  if (status === "here" && was === "off") theySeeIt(screenName);
}

/** A friend who signs on answers a message that waited for them. */
function theySeeIt(name) {
  const conv = conversations.get(name);
  if (!conv?.waits || !me.on) return;
  conv.waits = 0;
  later(() => {
    if (me.on) deliver(name, pick(TALK[name] ?? ANY));
  }, between(timing.signOnReply));
}

function deliver(name, text) {
  const conv = convOf(name);
  conv.typing = false;
  const message = msg(name, text);
  conv.messages.push(message);
  emit("im.typing", { name, typing: false });
  emit("im.message", { name, message });
  return message;
}

/** One change in who is here: someone signs on, goes away, comes back or signs off. Returns it. */
export function stepPresence() {
  const name = pick(FRIENDS);
  const p = PEOPLE[name];
  if (p.status === "off") setPresence(name, "here");
  else if (p.status === "away") setPresence(name, "here");
  else if (Math.random() < 0.8) setPresence(name, "away", pick(AWAYS));
  else setPresence(name, "off", null);
  return { screenName: name, status: p.status };
}
function loopPresence() {
  later(() => {
    if (!me.on) return;
    stepPresence();
    loopPresence();
  }, between(timing.presence));
}

// ---------- reads ----------

/** A person's public card, or a stand-in for an unknown name. No delay: for rendering. */
export function person(screenName) {
  return structuredClone(
    PEOPLE[screenName] ?? {
      screenName,
      emoji: "🙂",
      color: "c-blue",
      status: "off",
      away: null
    }
  );
}

/**
 * June's friends with their presence. `waits` is how many of June's messages
 * wait for a signed off friend. `mood` and `playing` come from the friend's page.
 * Never a last seen time.
 * @endpoint GET /api/friends → (Person & { waits: number, mood?: string, playing?: string })[]
 */
export function listFriends() {
  return reply(
    FRIENDS.map((name) => ({
      ...PEOPLE[name],
      ...MOODS[name],
      waits: conversations.get(name)?.waits ?? 0
    }))
  );
}

/**
 * One person by exact screen name.
 * @endpoint GET /api/people/{screenName} → Person | 404 not_found
 */
export function getPerson(screenName) {
  const found = PEOPLE[screenName];
  return found
    ? reply(found)
    : fail(404, "not_found", `Nobody is called ${screenName}.`);
}

/**
 * Adds someone to June's friend list. Emits "friends.changed".
 * @endpoint POST /api/friends { screenName } → Person | 404 not_found | 409 already_friends
 */
export function addFriend(screenName) {
  const found = PEOPLE[screenName];
  if (!found) return fail(404, "not_found", `Nobody is called ${screenName}.`);
  if (FRIENDS.includes(screenName))
    return fail(409, "already_friends", `${screenName} is already your friend.`);
  FRIENDS.push(screenName);
  emit("friends.changed", { added: screenName });
  return reply(found);
}

/**
 * June's own card with her status and settings.
 * @endpoint GET /api/me → Person & { autoReply: boolean, sounds: boolean, signOffMessage: string }
 */
export function getMe() {
  const { status, away, autoReply, sounds, signOffMessage } = me;
  return reply({
    ...PEOPLE[ME.screenName],
    status,
    away,
    autoReply,
    sounds,
    signOffMessage
  });
}

// ---------- IMs ----------

/**
 * The conversation with one person, oldest first. Anyone can be messaged.
 * @endpoint GET /api/im/{screenName} → { name, person: Person, messages: Message[], typing: boolean }
 *   Message = { id, from: string|null, text, format: {b,i,u,a}|null, at, kind: "msg"|"auto"|"sys" }
 */
export function getConversation(name) {
  const conv = convOf(name);
  return reply({
    name,
    person: person(name),
    messages: conv.messages,
    typing: conv.typing
  });
}

/**
 * Sends an IM. Returns the sent message and the lines the server adds at once
 * (an away friend's auto-reply, or "Your message waits"). A friend who is here
 * types and answers later: listen for "im.typing" and "im.message".
 * @endpoint POST /api/im/{screenName}/messages { text, format } → { message, followups: Message[] } | 400 empty | 409 signed_off
 */
export async function sendMessage(name, { text, format } = {}) {
  const body = String(text ?? "")
    .trim()
    .slice(0, 300);
  if (!body) return fail(400, "empty", "Type a message first.");
  if (!me.on) return fail(409, "signed_off", "Sign on to send messages.");
  const conv = convOf(name);
  const message = msg(ME.screenName, body, "msg", format ?? null);
  conv.messages.push(message);
  const them = person(name);
  const followups = [];
  if (them.status === "here") {
    const lines = TALK[name] ?? ANY;
    const line = lines[conv.turn++ % lines.length];
    later(
      () =>
        me.on &&
        (conv.typing = true) &&
        emit("im.typing", { name, typing: true }),
      between(timing.typingAfter)
    );
    later(() => me.on && deliver(name, line), between(timing.reply));
  } else if (them.status === "away") {
    if (!conv.autoSent) {
      conv.autoSent = true;
      followups.push(msg(name, them.away || "away", "auto"));
    }
    followups.push(msg(null, `Your message waits for ${name}.`, "sys"));
  } else {
    conv.waits++;
    followups.push(
      msg(null, `Your message waits. ${name} sees it when they sign on.`, "sys")
    );
  }
  conv.messages.push(...followups);
  return reply({ message, followups });
}

// ---------- away ----------

/**
 * Saved away messages, oldest first.
 * @endpoint GET /api/away-messages → string[]
 */
export function getAwayMessages() {
  return reply(saved);
}

/**
 * Saves an away message for later. Returns the saved list.
 * @endpoint POST /api/away-messages { text } → string[] | 400 empty
 */
export function saveAwayMessage(text) {
  const body = String(text ?? "")
    .trim()
    .slice(0, 120);
  if (!body) return fail(400, "empty", "Write what you are up to first.");
  if (!saved.includes(body)) saved.push(body);
  if (saved.length > 8) saved.shift();
  return reply(saved);
}

/**
 * Sets June's status. Going away needs a message; "autoReply" answers IMs with
 * it. While away, the server queues what arrives. Coming back keeps it for
 * getMissed().
 * @endpoint PUT /api/me/status { status: "here"|"away", message?, autoReply? } → Person & status fields | 400 empty
 */
export async function setStatus(status, { message, autoReply } = {}) {
  if (!me.on) return fail(409, "signed_off", "Sign on first.");
  if (status === "away") {
    const text = String(message ?? "")
      .trim()
      .slice(0, 120);
    if (!text) return fail(400, "empty", "Write what you are up to first.");
    me.away = text;
    me.autoReply = autoReply ?? me.autoReply;
    if (me.status !== "away") {
      me.status = "away";
      missed = [];
      pending = ARRIVALS.map((a) => ({ ...a }));
      pending.forEach((item) =>
        later(() => arrive(item), between(timing.arrivals))
      );
    }
  } else if (me.status === "away") {
    for (const item of [...pending]) arrive(item);
    me.status = "here";
    me.away = null;
  }
  PEOPLE[ME.screenName].status = me.status;
  PEOPLE[ME.screenName].away = me.away;
  emit("presence.changed", {
    screenName: ME.screenName,
    status: me.status,
    away: me.away,
    was: status === "away" ? "here" : "away"
  });
  return getMe();
}

function arrive(item) {
  if (!pending.includes(item)) return;
  pending = pending.filter((p) => p !== item);
  missed.push({
    id: newId("miss"),
    kind: item.kind,
    from: item.from,
    text: item.text,
    at: now()
  });
  if (item.kind === "im") {
    const conv = convOf(item.from);
    const note = msg(item.from, item.text);
    conv.messages.push(note);
    emit("im.message", { name: item.from, message: note });
    if (me.autoReply && me.away) {
      const auto = msg(ME.screenName, me.away, "auto");
      conv.messages.push(auto);
      emit("im.message", { name: item.from, message: auto });
    }
  }
  emit("me.missed", { count: missed.length });
}

/**
 * What arrived while June was away, oldest first.
 * @endpoint GET /api/me/missed → { id, kind: "im"|"page", from, text, at }[]
 */
export function getMissed() {
  return reply(missed);
}

/**
 * Clears the missed list ("Done" on While you were away).
 * @endpoint DELETE /api/me/missed → 204
 */
export function clearMissed() {
  missed = [];
  return reply();
}

// ---------- sign on and off ----------

/**
 * What the sign on screen shows before June signs on.
 * @endpoint GET /api/session → { screenName, emoji, color, waited: number }
 */
export function getSession() {
  return reply({ ...person(ME.screenName), waited });
}

/**
 * Signs June on. Starts the simulated people: kai finishes typing, noorlights
 * signs on, then someone changes every 20 to 60 seconds.
 * @endpoint POST /api/session { asAway?, sounds? } → { me, waited }
 */
export async function signOn({ asAway = false, sounds = true } = {}) {
  stopTimers();
  for (const [name, seed] of Object.entries(SEED))
    Object.assign(PEOPLE[name], seed);
  seedKai();
  pending = [];
  missed = [];
  Object.assign(me, {
    on: true,
    sounds,
    status: asAway ? "away" : "here",
    away: asAway ? saved[saved.length - 1] : null
  });
  PEOPLE[ME.screenName].status = me.status;
  PEOPLE[ME.screenName].away = me.away;
  const count = waited;
  waited = 0;
  later(
    () => me.on && deliver("kai_skates", "ok then saturday? 🛹"),
    timing.kaiFinishes
  );
  later(
    () =>
      me.on &&
      emit("presence.changed", {
        screenName: "noorlights",
        status: "here",
        away: null,
        was: "off"
      }),
    timing.noorSignsOn
  );
  loopPresence();
  return reply({ me: await getMe(), waited: count });
}

/**
 * Signs June off and saves her sign off message. Friends see it as her away message.
 * @endpoint DELETE /api/session { awayMessage? } → 204
 */
export async function signOff({ awayMessage } = {}) {
  const text = String(awayMessage ?? "")
    .trim()
    .slice(0, 120);
  if (text) me.signOffMessage = text;
  stopTimers();
  me.on = false;
  me.status = "off";
  me.away = me.signOffMessage;
  PEOPLE[ME.screenName].status = "off";
  PEOPLE[ME.screenName].away = me.away;
  pending = [];
  waited = 2;
  return reply();
}

export { ME };
