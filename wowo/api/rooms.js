// Chat rooms: the Rooms list, joining, messages, doors and the people who
// talk back. The server will run this simulation too; the UI only renders
// what these calls return and what arrives as push events.
// Owner: the rooms app. Find people lives in ./rooms-directory.js.
import { ME, reply, fail, emit, newId, now } from "./mock.js";
import { PEOPLE, FRIENDS, person } from "./people.js";
import { ROOM_PHOTOS, VOICE, ANSWER } from "./rooms-data.js";

export { ME, reply, fail, emit, newId, now, ROOM_PHOTOS };

/** Timing of the simulated people, in ms. Tests change it. */
export const sim = {
  chatter: true,
  chatterMin: 7000,
  chatterMax: 14000,
  replyMin: 1300,
  replyMax: 2600,
  typeMin: 700,
  typeMax: 1400,
  inviteMin: 2500,
  inviteMax: 5000
};

const GENERIC = ["haha", "yes!!", "same :)", "oh nice"];
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const between = (a, b) => a + Math.random() * (b - a);

// ---------- the rooms ----------
const rooms = new Map();
const mid = () => newId("msg");
const say = (from, text, fmt = {}) => ({
  id: mid(),
  kind: "say",
  from,
  text,
  fmt,
  at: now()
});
const door = (dir, who, away = "") => ({
  id: mid(),
  kind: "door",
  dir,
  who,
  away,
  at: now()
});
const sys = (text) => ({ id: mid(), kind: "sys", text, at: now() });
const photoMsg = (from, ids) => ({
  id: mid(),
  kind: "photo",
  from,
  photos: ids.map((id) => ROOM_PHOTOS.find((p) => p.id === id)).filter(Boolean),
  at: now()
});

function make(id, o) {
  const members = new Map();
  for (const [name, state = "here", note = "", away = ""] of o.members)
    members.set(name, { state, note, away });
  rooms.set(id, {
    id,
    name: o.name,
    emoji: o.emoji,
    color: o.color,
    kind: o.kind,
    invitedBy: o.invitedBy ?? null,
    topic: o.topic,
    host: o.host,
    members,
    log: o.log ?? [],
    joined: false,
    timers: new Set(),
    seen: 0
  });
}
const ring = "ring member";
make("friends_tonight", {
  name: "friends tonight",
  emoji: "🛹",
  color: "c-orange",
  kind: "friends",
  host: "kai_skates",
  topic: "Saturday plans · everyone welcome",
  members: [["kai_skates"], ["noorlights"], ["grandpa_jo"], ["mochi.exe"]],
  log: [
    door("in", "kai_skates"),
    say("kai_skates", "who is in for saturday"),
    say("grandpa_jo", "Hello. Is this the room.")
  ]
});
make("film_photo_ring", {
  name: "film photo ring",
  emoji: "📷",
  color: "c-grape",
  kind: "ring",
  host: "noorlights",
  topic: "show your last roll · open to ring members",
  members: [
    ["noorlights"],
    ["leo_draws"],
    ["mika.moth", "here", ring],
    ["filmfan_jo", "here", ring],
    ["pinecone", "here", ring],
    ["berry.tv", "here", ring],
    ["ana_banana", "away", "", "post-practice nap 😴"]
  ],
  log: [
    door("in", "noorlights"),
    say("noorlights", "ok who shot film this week"),
    say("leo_draws", "me!! portra in the snow"),
    photoMsg("leo_draws", ["ph_dusk", "ph_moon", "ph_hill"]),
    say("mika.moth", "my first roll ever, be nice 🙈"),
    say(ME.screenName, "the light in the second one!!"),
    door("out", "tomas_at_sea", "sailing til sunday ⛵"),
    say("noorlights", "mika welcome :) we all overexposed our first")
  ]
});
make("climbing_ring", {
  name: "climbing ring",
  emoji: "🧗",
  color: "c-teal",
  kind: "ring",
  host: "oscar_otter",
  topic: "beta, trips and sore fingers",
  members: [
    ["oscar_otter"],
    ["pinecone", "here", ring],
    ["lil.moss", "here", ring]
  ],
  log: [
    door("in", "oscar_otter"),
    say("oscar_otter", "the new route is a big one")
  ]
});
make("late_homework", {
  name: "late homework",
  emoji: "📚",
  color: "c-sun",
  kind: "friends",
  invitedBy: "kai_skates",
  host: "kai_skates",
  topic: "do it together, no pressure",
  members: [
    ["kai_skates"],
    ["ana_banana"],
    ["leo_draws"],
    ["rin.rin"],
    ["dadjokes99"]
  ],
  log: [
    door("in", "kai_skates"),
    say("kai_skates", "i have not started either")
  ]
});

make("skate_ring", {
  name: "skate ring",
  emoji: "🛹",
  color: "c-orange",
  kind: "ring",
  host: "kai_skates",
  topic: "tricks, spots and scraped knees",
  members: [
    ["kai_skates"],
    ["mochi.exe", "here", ring],
    ["oscar_otter", "here", ring]
  ],
  log: [door("in", "kai_skates"), say("kai_skates", "park is empty right now")]
});

const hereNames = (r) =>
  [...r.members].filter(([, m]) => m.state === "here").map(([n]) => n);
const sub = (r) =>
  r.invitedBy
    ? `${r.invitedBy} invited you`
    : r.kind === "ring"
      ? "ring room"
      : "your friends";
function summary(r) {
  const people = hereNames(r).length;
  return {
    id: r.id,
    name: r.name,
    emoji: r.emoji,
    color: r.color,
    kind: r.kind,
    invitedBy: r.invitedBy,
    sub: sub(r),
    people,
    open: people > 0,
    joined: r.joined
  };
}
function memberList(r) {
  return [...r.members].map(([name, m]) => ({
    ...person(name),
    state: m.state,
    note: m.note,
    away: m.state === "away" ? m.away || person(name).away || "" : "",
    host: name === r.host,
    friend: FRIENDS.includes(name),
    me: name === ME.screenName
  }));
}
const detail = (r) => ({
  ...summary(r),
  topic: r.topic,
  host: r.host,
  members: memberList(r)
});
const norm = (id) => String(id).replace(/-/g, "_");
const must = async (id) =>
  rooms.get(norm(id)) ?? fail(404, "not_found", "That room is closed.");
const membersChanged = (r) => {
  emit("room.members", {
    roomId: r.id,
    members: memberList(r),
    people: hereNames(r).length
  });
  emit("rooms.changed", {});
};

/**
 * Open rooms with how many people are in each.
 * @endpoint GET /api/rooms → Room[] ({ id, name, emoji, color, kind: "friends"|"ring", invitedBy, sub, people, open, joined })
 */
export const listRooms = async () => reply([...rooms.values()].map(summary));

/**
 * One room with its topic and members. Does not join it.
 * @endpoint GET /api/rooms/{roomId} → Room & { topic, host, members } | 404 not_found
 */
export const getRoom = async (roomId) => reply(detail(await must(roomId)));

/**
 * Joins a room. Returns the room, its history and a "came in" line for you.
 * @endpoint POST /api/rooms/{roomId}/join → { room, history: Message[] } | 404 not_found
 */
export async function joinRoom(roomId) {
  roomId = norm(roomId);
  const r = await must(roomId);
  if (!r.joined) {
    r.joined = true;
    r.members.set(ME.screenName, { state: "here", note: "", away: "" });
    r.log.push(door("in", ME.screenName));
    r.seen = r.log.length;
    membersChanged(r);
    schedule(r);
    if (r.members.size === 1)
      later(r, between(sim.inviteMin, sim.inviteMax), () => arrive(r));
  }
  return reply({ room: detail(r), history: r.log.slice(-60) });
}

/**
 * Leaves a room. A room nobody else is in closes.
 * @endpoint POST /api/rooms/{roomId}/leave → { ok: true }
 */
export async function leaveRoom(roomId) {
  roomId = norm(roomId);
  const r = rooms.get(roomId);
  if (!r?.joined) return reply({ ok: true });
  r.joined = false;
  r.members.delete(ME.screenName);
  for (const t of r.timers) clearTimeout(t);
  r.timers.clear();
  r.log.push(door("out", ME.screenName));
  if (!r.members.size || r.custom) rooms.delete(roomId);
  else membersChanged(r);
  emit("rooms.changed", {});
  return reply({ ok: true });
}

/**
 * Starts a new room with you in it as host.
 * @endpoint POST /api/rooms { name } → Room | 400 bad_name | 409 name_taken
 */
export async function createRoom(name) {
  const clean = String(name ?? "")
    .trim()
    .replace(/\s+/g, " ");
  if (!clean) return fail(400, "bad_name", "Give the room a name.");
  if (clean.length > 30)
    return fail(400, "bad_name", "Room names are 30 letters or fewer.");
  if (
    [...rooms.values()].some(
      (r) => r.name.toLowerCase() === clean.toLowerCase()
    )
  ) {
    return fail(409, "name_taken", "A room has that name already.");
  }
  const id = "room_" + newId("r").slice(2);
  make(id, {
    name: clean,
    emoji: "💬",
    color: "c-blue",
    kind: "friends",
    host: ME.screenName,
    topic: "new room · invite your friends",
    members: []
  });
  rooms.get(id).custom = true;
  emit("rooms.changed", {});
  return reply(summary(rooms.get(id)));
}

/**
 * Says something in the room. Others may answer; that arrives as "room.message".
 * @endpoint POST /api/rooms/{roomId}/messages { text, fmt: { b, i, u } } → Message | 400 empty | 409 not_in_room
 */
export async function sendMessage(roomId, { text, fmt = {} } = {}) {
  const r = await must(roomId);
  const clean = String(text ?? "")
    .trim()
    .slice(0, 300);
  if (!clean) return fail(400, "empty", "Type something first.");
  if (!r.joined) return fail(409, "not_in_room", "Join the room first.");
  const m = say(ME.screenName, clean, { b: !!fmt.b, i: !!fmt.i, u: !!fmt.u });
  r.log.push(m);
  answer(r);
  return reply(m);
}

/**
 * Photos you can share into a room.
 * @endpoint GET /api/me/photos → { id, css }[]
 */
export const listRoomPhotos = () => reply(ROOM_PHOTOS);

/**
 * Shares photos into the room.
 * @endpoint POST /api/rooms/{roomId}/photos { photoIds } → Message | 400 no_photos | 409 not_in_room
 */
export async function shareRoomPhotos(roomId, photoIds) {
  const r = await must(roomId);
  const m = photoMsg(ME.screenName, photoIds ?? []);
  if (!m.photos.length) return fail(400, "no_photos", "Pick a photo.");
  if (!r.joined) return fail(409, "not_in_room", "Join the room first.");
  r.log.push(m);
  if (Math.random() < 0.8)
    later(r, between(1500, 3000), () =>
      said(r, pick(["love the colors", "ooh", "that light!!", "nice one"]))
    );
  return reply(m);
}

/**
 * Asks friends who are here to join. Returns the line to show. Some come in.
 * @endpoint POST /api/rooms/{roomId}/invites { screenNames } → { invited: string[], message: Message } | 400 nobody
 */
export async function inviteToRoom(roomId, screenNames) {
  const r = await must(roomId);
  const names = [...new Set(screenNames ?? [])].filter(
    (n) => PEOPLE[n] && n !== ME.screenName
  );
  if (!names.length) return fail(400, "nobody", "Pick someone to invite.");
  const m = sys(`You invited ${names.join(", ")}.`);
  r.log.push(m);
  for (const n of names) {
    if (PEOPLE[n].status !== "off" && !r.members.has(n))
      later(r, between(sim.inviteMin, sim.inviteMax), () => arrive(r, n));
  }
  return reply({ invited: names, message: m });
}

/**
 * Reports the room to the wowo team.
 * @endpoint POST /api/rooms/{roomId}/reports { reason } → { message: Message }
 */
export async function reportRoom(roomId) {
  const r = await must(roomId);
  const m = sys(
    "You reported this room. Thanks. A person on the wowo team will look."
  );
  r.log.push(m);
  return reply({ message: m });
}

// ---------- the people in the room ----------
function later(r, ms, fn) {
  const t = setTimeout(() => {
    r.timers.delete(t);
    if (r.joined) fn();
  }, ms);
  t.unref?.();
  r.timers.add(t);
}
function said(r, text, from) {
  const who =
    from ?? pick(hereNames(r).filter((n) => n !== ME.screenName) || []);
  if (!who) return;
  emit("room.typing", { roomId: r.id, who, typing: true });
  later(r, between(sim.typeMin, sim.typeMax), () => {
    const m = say(who, text);
    r.log.push(m);
    emit("room.typing", { roomId: r.id, who, typing: false });
    emit("room.message", { roomId: r.id, message: m });
  });
}
function answer(r) {
  const others = hereNames(r).filter((n) => n !== ME.screenName);
  if (!others.length) return;
  const rank = [...others].sort(() => Math.random() - 0.5);
  const first = rank.find((n) => ANSWER[n]) ?? rank[0];
  later(r, between(sim.replyMin, sim.replyMax), () =>
    said(r, pick(ANSWER[first] ?? GENERIC), first)
  );
  if (others.length > 2 && Math.random() < 0.35) {
    const second = rank.find((n) => n !== first);
    later(r, between(sim.replyMax + 1000, sim.replyMax + 3000), () =>
      said(r, pick(ANSWER[second] ?? GENERIC), second)
    );
  }
}
function arrive(r, who) {
  const free = Object.keys(PEOPLE).filter(
    (n) =>
      n !== ME.screenName && !r.members.has(n) && PEOPLE[n].status !== "off"
  );
  who ??= pick(free);
  if (!who || r.members.has(who)) return;
  r.members.set(who, {
    state: "here",
    note: r.kind === "ring" && !FRIENDS.includes(who) ? ring : "",
    away: ""
  });
  const m = door("in", who);
  r.log.push(m);
  emit("room.message", { roomId: r.id, message: m });
  membersChanged(r);
}
function depart(r) {
  const gone = pick(
    hereNames(r).filter((n) => n !== ME.screenName && n !== r.host)
  );
  if (!gone) return;
  const away = person(gone).away ?? "";
  r.members.delete(gone);
  const m = door("out", gone, away);
  r.log.push(m);
  emit("room.message", { roomId: r.id, message: m });
  membersChanged(r);
}
function schedule(r) {
  if (!sim.chatter) return;
  later(r, between(sim.chatterMin, sim.chatterMax), () => {
    const n = hereNames(r).length;
    const roll = Math.random();
    if (roll < 0.62 || n < 3) {
      const who = pick(hereNames(r).filter((x) => x !== ME.screenName));
      if (who) said(r, pick(VOICE[who] ?? GENERIC), who);
    } else if (roll < 0.8 && n < 9) arrive(r);
    else depart(r);
    schedule(r);
  });
}
