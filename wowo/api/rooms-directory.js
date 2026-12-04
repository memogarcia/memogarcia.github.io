// Find people: everyone signed on this hour, from the live API, with who is
// on right now. No made-up pages: if the directory shows a name, that person
// took it this hour.
// Owner: the rooms app. Chat rooms live in ./rooms.js.
import { ME, fail } from "./mock.js";
import { listFriends } from "./people.js";
import { listRooms } from "./rooms.js";

const RANK = { here: 0, away: 1, off: 2 };
const byPresence = (a, b) =>
  RANK[a.status] - RANK[b.status] || a.screenName.localeCompare(b.screenName, undefined, { sensitivity: "base" });

/**
 * Everyone signed on this hour, here first, then away, then signed off.
 * A search looks at screen names and away messages; an exact name comes first.
 * @endpoint GET /api/friends → Person[]
 * @returns {{ people: Person[], counts: { all: number, here: number, away: number, off: number } }}
 */
export async function searchPeople(query = "", { status = null } = {}) {
  const everyone = (await listFriends()).filter((p) => p.screenName !== ME.screenName);
  const counts = { all: everyone.length, here: 0, away: 0, off: 0 };
  for (const p of everyone) counts[p.status] = (counts[p.status] ?? 0) + 1;
  const q = String(query).trim().toLowerCase();
  const people = everyone
    .filter((p) => !status || p.status === status)
    .filter((p) => !q || `${p.screenName} ${p.away ?? ""}`.toLowerCase().includes(q))
    .sort(byPresence);
  const exact = people.findIndex((p) => p.screenName.toLowerCase() === q);
  if (exact > 0) people.unshift(...people.splice(exact, 1));
  return { people, counts };
}

/**
 * Chat rooms open right now, busiest first.
 * @endpoint GET /api/rooms → Room[]
 */
export async function openRooms() {
  return (await listRooms()).filter((r) => r.open).sort((a, b) => (b.people ?? 0) - (a.people ?? 0));
}

/** What the Add friend window says about someone. */
export function whereIs(p) {
  if (!p) return "";
  if (p.status === "here") return "on wowo right now";
  if (p.status === "away") return p.away ? `away: ${p.away}` : "away";
  return "signed off this hour";
}

export { fail };
