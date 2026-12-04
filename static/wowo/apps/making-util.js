// Small helpers shared by the making windows.
import { ApiError } from "../api/mock.js";
import { esc, $ } from "../desk.js";

/** The person's emoji bubble, in the same markup as the friend list. */
export const bubble = (p, extra = "") =>
  `<span class="bi ${extra} ${p.color}">${esc(p.emoji)}</span>`;

/** Shows a short message at the top of a window body, or clears it with no text. */
export function say(win, text) {
  let box = $(".mk-msg", win);
  if (!text) return box?.remove();
  if (!box) {
    box = document.createElement("p");
    box.className = "mk-msg";
    box.setAttribute("role", "alert");
    win.querySelector(".bar").after(box);
  }
  box.textContent = text;
}

/**
 * Awaits an api call. On an ApiError shows its message in the window and
 * returns undefined; anything else is a bug and is thrown.
 */
export async function guard(win, call) {
  try {
    const value = await call;
    say(win, "");
    return value;
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    say(win, error.message);
    return undefined;
  }
}

/** Keeps `fn` from running more often than once per `ms`; the last call wins. */
export function debounce(fn, ms) {
  let timer = 0;
  const run = (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), ms);
  };
  run.flush = () => clearTimeout(timer);
  return run;
}
