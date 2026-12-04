// People, friends, presence, IMs, away messages, sign on and off: the live
// wowo API (see ../live.js). Everyone signed on this hour is on everyone's
// friend list. Other api/ files still import `person`, `PEOPLE` and `FRIENDS`
// from here for the preview apps that are not live yet (photos, pages, plans).
//
// Push events from the server, re-emitted to the apps:
//   "presence.changed" { screenName, status, away, was }
//   "im.message"       { name, message }   a message from someone else
//   "im.typing"        { name, typing }
//   "me.missed"        { count }           while away, a message arrived
import { ME, setMe, request, emit } from "./mock.js";
import * as live from "../live.js";
import { PEOPLE, FRIENDS, timing } from "./people-data.js";

export { PEOPLE, FRIENDS, timing, ME };

const enc = encodeURIComponent;

/** Keeps a real person's card where `person()` and the preview apps find it. */
function remember(card) {
  if (!card?.screenName) return card;
  PEOPLE[card.screenName] = { ...(PEOPLE[card.screenName] ?? {}), ...card };
  return card;
}

// Every push event passes here first, so the cache stays current whoever listens.
function pass(topic, payload) {
  if (topic === "presence.changed" && PEOPLE[payload.screenName]) {
    PEOPLE[payload.screenName].status = payload.status;
    PEOPLE[payload.screenName].away = payload.away;
  }
  emit(topic, payload);
}

// ---------- reads ----------

/** A person's card from what this page has seen, or a stand-in. No delay: for rendering. */
export function person(screenName) {
  return structuredClone(
    PEOPLE[screenName] ?? { screenName, emoji: "🙂", color: "c-blue", status: "off", away: null }
  );
}

/**
 * Everyone signed on this hour, with their presence.
 * @endpoint GET /api/friends → (Person & { waits: number })[]
 */
export async function listFriends() {
  const list = await request("GET", "/api/friends");
  return list.map(remember);
}

/**
 * One person by exact screen name.
 * @endpoint GET /api/people/{screenName} → Person | 404 not_found
 */
export async function getPerson(screenName) {
  return remember(await request("GET", `/api/people/${enc(screenName)}`));
}

/**
 * Everyone here is already a friend; the server says so.
 * @endpoint POST /api/friends { screenName } → 404 not_found | 409 already_friends
 */
export function addFriend(screenName) {
  return request("POST", "/api/friends", { screenName });
}

/**
 * Your own card with status and settings.
 * @endpoint GET /api/me → Person & { autoReply, sounds, signOffMessage }
 */
export async function getMe() {
  return remember(await request("GET", "/api/me"));
}

// ---------- IMs ----------

/**
 * The conversation with one person this hour, oldest first.
 * @endpoint GET /api/im/{screenName} → { name, person, messages: Message[], typing }
 *   Message = { id, from: string|null, text, format: {b,i,u,a}|null, at, kind: "msg"|"auto"|"sys" }
 */
export async function getConversation(name) {
  const conv = await request("GET", `/api/im/${enc(name)}`);
  remember(conv.person);
  return conv;
}

/**
 * Sends an IM. An away person's auto-reply and "your message waits" come back
 * at once as `followups`; their answers arrive as "im.message".
 * @endpoint POST /api/im/{screenName}/messages { text, format } → { message, followups } | 400 empty | 409 signed_off
 */
export function sendMessage(name, { text, format } = {}) {
  return request("POST", `/api/im/${enc(name)}/messages`, { text, format: format ?? null });
}

const pingers = new Map();
/** Call on every keystroke in an IM; tells them you are typing. */
export function typingTo(name) {
  if (!pingers.has(name))
    pingers.set(
      name,
      live.typingPinger((typing) => request("POST", `/api/im/${enc(name)}/typing`, { typing }))
    );
  pingers.get(name)();
}

// ---------- away ----------

/** @endpoint GET /api/away-messages → string[] */
export const getAwayMessages = () => request("GET", "/api/away-messages");

/** @endpoint POST /api/away-messages { text } → string[] | 400 empty */
export const saveAwayMessage = (text) => request("POST", "/api/away-messages", { text });

/**
 * Sets your status. Going away needs a message; "autoReply" answers IMs with it.
 * @endpoint PUT /api/me/status { status: "here"|"away", message?, autoReply? } → Me | 400 empty
 */
export async function setStatus(status, { message, autoReply } = {}) {
  return remember(await request("PUT", "/api/me/status", { status, message, autoReply }));
}

/** @endpoint GET /api/me/missed → { id, kind: "im", from, text, at }[] */
export const getMissed = () => request("GET", "/api/me/missed");

/** @endpoint DELETE /api/me/missed → 204 */
export const clearMissed = () => request("DELETE", "/api/me/missed");

// ---------- sign on and off ----------

/**
 * What the sign on screen shows: the last name used and how the hour stands.
 * @endpoint GET /api/world → { epoch, resetsAt, online, people, terms }
 */
let terms = null; // the terms version the server asks people to agree to
export const termsVersion = () => terms;
export async function getSession() {
  const world = await live.getWorld();
  if (world.terms) terms = world.terms;
  return { screenName: live.lastName(), waited: 0, world };
}

/**
 * Signs on with a screen name (or as the same person again this hour) and
 * opens the push socket.
 * `terms` is the version of wowo.social/terms they agreed to (from /api/world).
 * @endpoint POST /api/session { screenName, terms, asAway?, sounds? } → { token, me, waited } | 400 bad_name | 400 terms | 409 name_taken
 */
export async function signOn({ screenName = "", asAway = false, sounds = true } = {}) {
  if (!terms) await getSession().catch(() => {});
  const session = await live.signOn(screenName, { asAway, sounds, terms: terms ?? "" });
  setMe(session.me);
  remember(session.me);
  live.connect(pass);
  return { me: session.me, waited: session.waited };
}

/**
 * Signs off and saves your sign off message.
 * @endpoint DELETE /api/session { awayMessage? } → 204
 */
export function signOff({ awayMessage } = {}) {
  return live.signOff(String(awayMessage ?? ""));
}

/** Runs `fn(reason)` when the hour ends or the server forgets this person. */
export const onSignedOut = live.onSignedOut;
export const { minutesLeft, scheduleReset } = live;
