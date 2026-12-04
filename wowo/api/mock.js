// The mock backend every wowo app talks to.
//
// Each file in api/ is the client for one part of the future wowo server.
// Its functions are async and return plain JSON-shaped data, exactly what an
// HTTP endpoint will return later. Today they answer from memory after a short
// delay; integrating means replacing a function body with `request(...)` and
// nothing in apps/ changes.
//
// Rules for api/ files:
// - No DOM. No imports from desk.js or apps/. They must run in Node too.
// - Return copies (use `reply`), never the stored objects, so the UI cannot
//   change "server" state without calling the API.
// - Every function documents its future endpoint with an `@endpoint` line.
// - Push events (someone signs on, a message arrives) go through `emit`;
//   apps listen with `on`. Later these come from one WebSocket.

import { ApiError, request as liveRequest } from "../live.js";

/**
 * Who is signed on. Starts as the preview's june.bug and becomes the real
 * person when they sign on (see `setMe`). Read it, never replace it.
 */
export const ME = { screenName: "june.bug", emoji: "🐞", color: "c-blue" };

/** Sets ME to the person who signed on. */
export function setMe({ screenName, emoji, color }) {
  Object.assign(ME, { screenName, emoji, color });
}

/** Simulated network delay in milliseconds. Set both to 0 in tests. */
export const latency = { min: 40, max: 140 };

const wait = () =>
  new Promise((resolve) => {
    const ms = latency.min + Math.random() * (latency.max - latency.min);
    if (ms <= 0) resolve();
    else setTimeout(resolve, ms);
  });

/** Resolves with a deep copy of `value` after a realistic delay. */
export async function reply(value) {
  await wait();
  return value === undefined ? undefined : structuredClone(value);
}

export { ApiError };

/** Rejects after a realistic delay, the way a 4xx response will. */
export async function fail(status, code, message) {
  await wait();
  throw new ApiError(status, code, message);
}

/** A new id, the shape the server will use. */
export function newId(prefix) {
  const random = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  return `${prefix}_${random.replace(/-/g, "").slice(0, 12)}`;
}

/** Now as an ISO string, like the server's timestamps. */
export const now = () => new Date().toISOString();

// ---------- push events ----------
const listeners = new Map();

/**
 * Listens for a push event. Topics are "<area>.<event>", for example
 * "im.message", "presence.changed", "room.message". Returns an unsubscribe.
 */
export function on(topic, fn) {
  if (!listeners.has(topic)) listeners.set(topic, new Set());
  listeners.get(topic).add(fn);
  return () => listeners.get(topic)?.delete(fn);
}

/** Sends a push event to listeners, after `delay` ms (as if from the server). */
export function emit(topic, payload, delay = 0) {
  const send = () => {
    for (const fn of listeners.get(topic) ?? []) {
      try {
        fn(structuredClone(payload));
      } catch (error) {
        console.error(`wowo: listener for ${topic} failed`, error);
      }
    }
  };
  if (delay > 0) setTimeout(send, delay);
  else queueMicrotask(send);
}

/** The real transport: one JSON call to the live wowo API. */
export const request = liveRequest;
