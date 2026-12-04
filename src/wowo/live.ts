// The live wowo client: talks to the Rust API on wowo.social.
//
// Built to static/wowo/live.js (ES module) by scripts/build-tools.mjs. The
// plain-JS files in static/wowo/api/ import it; nothing in apps/ does.
//
// - Signing on gives a bearer token. It lives in localStorage until the hour
//   ends, so a reload signs back on as the same person.
// - Push events arrive on one WebSocket as { topic, payload } and are handed
//   to the `emit` the caller passes to `connect`.
// - At the top of every hour the server sends "world.reset" and forgets
//   everyone. The token is dropped and the desktop goes back to sign on.

export type Status = "here" | "away" | "off";

export interface Person {
  screenName: string;
  emoji: string;
  color: string;
  status: Status;
  away: string | null;
}

export interface World {
  epoch: number;
  resetsAt: string;
  online: number;
  people: number;
}

export interface Session {
  token: string;
  me: Person & { autoReply: boolean; sounds: boolean; signOffMessage: string };
  waited: number;
}

type Emit = (topic: string, payload: unknown) => void;

const TOKEN_KEY = "wowo.live.token";
const NAME_KEY = "wowo.live.name";

/** Where the API lives: a local server while developing, wowo.social otherwise. */
export const API_BASE: string = (() => {
  const override = new URLSearchParams(location.search).get("api");
  if (override) return override.replace(/\/$/, "");
  const local = ["localhost", "127.0.0.1"].includes(location.hostname);
  return local ? "http://127.0.0.1:8137" : "https://wowo.social";
})();

/** An error the API returned: `{ code, message }` with an HTTP status. */
export class ApiError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const store = {
  get: (key: string): string | null => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set: (key: string, value: string | null): void => {
    try {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    } catch {
      // Private mode: the session lasts until the tab closes.
    }
  }
};

let token: string | null = store.get(TOKEN_KEY);

/** The screen name used last time, to fill in the sign on box. */
export const lastName = (): string => store.get(NAME_KEY) ?? "";

function keep(session: Session): void {
  token = session.token;
  store.set(TOKEN_KEY, token);
  store.set(NAME_KEY, session.me.screenName);
}

function forget(): void {
  token = null;
  store.set(TOKEN_KEY, null);
}

const signedOutListeners = new Set<(reason: string) => void>();

/** Runs `fn` when the server no longer knows this person (new hour, or 401). */
export function onSignedOut(fn: (reason: string) => void): () => void {
  signedOutListeners.add(fn);
  return () => signedOutListeners.delete(fn);
}

function signedOut(reason: string): void {
  forget();
  disconnect();
  for (const fn of signedOutListeners) fn(reason);
}

/** One JSON call to the API. Throws ApiError on a non-2xx answer. */
export async function request<T = unknown>(method: string, path: string, body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      headers: {
        ...(body === undefined ? {} : { "content-type": "application/json" }),
        ...(token ? { authorization: `Bearer ${token}` } : {})
      },
      body: body === undefined ? undefined : JSON.stringify(body)
    });
  } catch {
    throw new ApiError(0, "offline", "Can't reach wowo right now. Check your connection.");
  }
  const data = response.status === 204 ? undefined : await response.json().catch(() => undefined);
  if (!response.ok) {
    const code = data?.code ?? "error";
    if (response.status === 401 && token) signedOut("expired");
    throw new ApiError(response.status, code, data?.message ?? response.statusText);
  }
  return data as T;
}

// ---------- session ----------

export const getWorld = (): Promise<World> => request<World>("GET", "/api/world");

export async function signOn(screenName: string, opts: { asAway?: boolean; sounds?: boolean } = {}): Promise<Session> {
  const session = await request<Session>("POST", "/api/session", { screenName, ...opts });
  keep(session);
  return session;
}

export async function signOff(awayMessage: string): Promise<void> {
  disconnect();
  try {
    await request("DELETE", "/api/session", { awayMessage });
  } finally {
    // Keep the token: signing on again this hour keeps the same name.
  }
}

export const hasToken = (): boolean => token !== null;

// ---------- push events ----------

let socket: WebSocket | null = null;
let wanted = false;
let retry = 0;
let retryTimer: ReturnType<typeof setTimeout> | undefined;
let resetTimer: ReturnType<typeof setTimeout> | undefined;

/** Opens the push socket and keeps it open until `disconnect`. */
export function connect(emit: Emit): void {
  wanted = true;
  clearTimeout(retryTimer);
  if (!token || (socket && socket.readyState <= WebSocket.OPEN)) return;
  const url = `${API_BASE.replace(/^http/, "ws")}/api/ws?token=${encodeURIComponent(token)}`;
  const ws = new WebSocket(url);
  socket = ws;
  ws.onopen = () => {
    retry = 0;
  };
  ws.onmessage = (event) => {
    let data: { topic?: string; payload?: unknown };
    try {
      data = JSON.parse(String(event.data));
    } catch {
      return;
    }
    if (!data.topic) return;
    if (data.topic === "world.reset") return signedOut("reset");
    emit(data.topic, data.payload ?? {});
  };
  ws.onclose = () => {
    if (socket === ws) socket = null;
    if (!wanted || !token) return;
    // Back off 1, 2, 4 … 15 seconds; check the token is still good first.
    const wait = Math.min(15000, 1000 * 2 ** retry++);
    retryTimer = setTimeout(async () => {
      try {
        await request("GET", "/api/session");
        connect(emit);
      } catch (error) {
        if ((error as ApiError).status !== 401) connect(emit);
      }
    }, wait);
  };
}

export function disconnect(): void {
  wanted = false;
  clearTimeout(retryTimer);
  socket?.close();
  socket = null;
}

/** Calls `warn` a few minutes before the hour ends, and `end` when it does. */
export function scheduleReset(resetsAt: string, warn: (minutes: number) => void, end: () => void): void {
  clearTimeout(resetTimer);
  const left = Date.parse(resetsAt) - Date.now();
  const warnAt = left - 5 * 60_000;
  if (warnAt > 0) resetTimer = setTimeout(() => {
    warn(5);
    resetTimer = setTimeout(end, 5 * 60_000 + 2000);
  }, warnAt);
  else resetTimer = setTimeout(end, Math.max(0, left) + 2000);
}

/** Minutes until `resetsAt`, at least 0. */
export const minutesLeft = (resetsAt: string): number =>
  Math.max(0, Math.ceil((Date.parse(resetsAt) - Date.now()) / 60_000));

// ---------- typing ----------

/**
 * Returns a function to call on every keystroke. It posts "typing" at most
 * every 3 seconds, and "stopped" after 4 quiet seconds.
 */
export function typingPinger(post: (typing: boolean) => Promise<unknown>): () => void {
  let last = 0;
  let quiet: ReturnType<typeof setTimeout> | undefined;
  return () => {
    const now = Date.now();
    if (now - last > 3000) {
      last = now;
      post(true).catch(() => {});
    }
    clearTimeout(quiet);
    quiet = setTimeout(() => {
      last = 0;
      post(false).catch(() => {});
    }, 4000);
  };
}
