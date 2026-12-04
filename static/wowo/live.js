// Built from src/wowo/live.ts by scripts/build-tools.mjs. Do not edit.

// src/wowo/live.ts
var TOKEN_KEY = "wowo.live.token";
var NAME_KEY = "wowo.live.name";
var API_BASE = (() => {
  const override = new URLSearchParams(location.search).get("api");
  if (override) return override.replace(/\/$/, "");
  const local = ["localhost", "127.0.0.1"].includes(location.hostname);
  return local ? "http://127.0.0.1:8137" : "https://wowo.social";
})();
var ApiError = class extends Error {
  status;
  code;
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
};
var store = {
  get: (key) => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set: (key, value) => {
    try {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    } catch {
    }
  }
};
var token = store.get(TOKEN_KEY);
var lastName = () => store.get(NAME_KEY) ?? "";
function keep(session) {
  token = session.token;
  store.set(TOKEN_KEY, token);
  store.set(NAME_KEY, session.me.screenName);
}
function forget() {
  token = null;
  store.set(TOKEN_KEY, null);
}
var signedOutListeners = /* @__PURE__ */ new Set();
function onSignedOut(fn) {
  signedOutListeners.add(fn);
  return () => signedOutListeners.delete(fn);
}
function signedOut(reason) {
  forget();
  disconnect();
  for (const fn of signedOutListeners) fn(reason);
}
async function request(method, path, body) {
  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      headers: {
        ...body === void 0 ? {} : { "content-type": "application/json" },
        ...token ? { authorization: `Bearer ${token}` } : {}
      },
      body: body === void 0 ? void 0 : JSON.stringify(body)
    });
  } catch {
    throw new ApiError(0, "offline", "Can't reach wowo right now. Check your connection.");
  }
  const data = response.status === 204 ? void 0 : await response.json().catch(() => void 0);
  if (!response.ok) {
    const code = data?.code ?? "error";
    if (response.status === 401 && token) signedOut("expired");
    throw new ApiError(response.status, code, data?.message ?? response.statusText);
  }
  return data;
}
var getWorld = () => request("GET", "/api/world");
async function signOn(screenName, opts = {}) {
  const session = await request("POST", "/api/session", { screenName, ...opts });
  keep(session);
  return session;
}
async function signOff(awayMessage) {
  disconnect();
  try {
    await request("DELETE", "/api/session", { awayMessage });
  } finally {
  }
}
var hasToken = () => token !== null;
var socket = null;
var wanted = false;
var retry = 0;
var retryTimer;
var resetTimer;
function connect(emit) {
  wanted = true;
  clearTimeout(retryTimer);
  if (!token || socket && socket.readyState <= WebSocket.OPEN) return;
  const url = `${API_BASE.replace(/^http/, "ws")}/api/ws?token=${encodeURIComponent(token)}`;
  const ws = new WebSocket(url);
  socket = ws;
  ws.onopen = () => {
    retry = 0;
  };
  ws.onmessage = (event) => {
    let data;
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
    const wait = Math.min(15e3, 1e3 * 2 ** retry++);
    retryTimer = setTimeout(async () => {
      try {
        await request("GET", "/api/session");
        connect(emit);
      } catch (error) {
        if (error.status !== 401) connect(emit);
      }
    }, wait);
  };
}
function disconnect() {
  wanted = false;
  clearTimeout(retryTimer);
  socket?.close();
  socket = null;
}
function scheduleReset(resetsAt, warn, end) {
  clearTimeout(resetTimer);
  const left = Date.parse(resetsAt) - Date.now();
  const warnAt = left - 5 * 6e4;
  if (warnAt > 0) resetTimer = setTimeout(() => {
    warn(5);
    resetTimer = setTimeout(end, 5 * 6e4 + 2e3);
  }, warnAt);
  else resetTimer = setTimeout(end, Math.max(0, left) + 2e3);
}
var minutesLeft = (resetsAt) => Math.max(0, Math.ceil((Date.parse(resetsAt) - Date.now()) / 6e4));
function typingPinger(post) {
  let last = 0;
  let quiet;
  return () => {
    const now = Date.now();
    if (now - last > 3e3) {
      last = now;
      post(true).catch(() => {
      });
    }
    clearTimeout(quiet);
    quiet = setTimeout(() => {
      last = 0;
      post(false).catch(() => {
      });
    }, 4e3);
  };
}
export {
  API_BASE,
  ApiError,
  connect,
  disconnect,
  getWorld,
  hasToken,
  lastName,
  minutesLeft,
  onSignedOut,
  request,
  scheduleReset,
  signOff,
  signOn,
  typingPinger
};
