import { $, $$ } from "../desk.js";
import { format, loadIm, sendIm, sendBuzz } from "../talk.js";

const lbl = (el) => el.textContent.trim();

// ---------- IM windows ----------
const TOOLS = {
  B: "Bold",
  I: "Italic",
  U: "Underline",
  A: "Red text",
  "🙂": "Smile",
  "🫨": "Buzz"
};
function imOpened(win) {
  for (const span of $$(".tools > span:not(.sep)", win)) {
    span.setAttribute("role", "button");
    span.tabIndex = 0;
    span.setAttribute("aria-label", TOOLS[lbl(span)] || lbl(span));
    if (TOOLS[lbl(span)] !== "Smile" && TOOLS[lbl(span)] !== "Buzz")
      span.setAttribute("aria-pressed", String(span.classList.contains("on")));
  }
  loadIm(win);
}
function imClick(event, win) {
  const tool = event.target.closest(".tools > span:not(.sep)");
  if (!tool) return false;
  const input = $("input[name=say]", win);
  if (lbl(tool) === "🫨") sendBuzz(win);
  else if (lbl(tool) === "🙂") input.value += "🙂";
  else {
    tool.classList.toggle("on");
    tool.setAttribute("aria-pressed", String(tool.classList.contains("on")));
  }
  input.focus({ preventScroll: true });
  return true;
}
function imSubmit(event, win) {
  const input = $("input[name=say]", win);
  const text = input.value.trim();
  if (text) {
    input.value = "";
    sendIm(win, text, format(win));
  }
  return true;
}
function imKey(event, win) {
  if (
    (event.key === "Enter" || event.key === " ") &&
    event.target.matches(".tools > span")
  ) {
    event.preventDefault();
    return imClick({ target: event.target }, win);
  }
  return false;
}

export const IM = { opened: imOpened, click: imClick, submit: imSubmit, key: imKey };
