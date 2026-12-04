// Plans, Boards, Pin it and the App maker.
import { register } from "./registry.js";
import { plans } from "./making-plans.js";
import { boards } from "./making-boards.js";
import { pinIt } from "./making-pin.js";
import { maker } from "./making-maker.js";

const WINDOWS = {
  Plans: plans,
  Boards: boards,
  "Pin it": pinIt,
  "App maker": maker
};
const of = (win) => WINDOWS[win.getAttribute("aria-label")];

register({
  name: "making",
  owns: (label) => label in WINDOWS,
  mount: (win) => of(win).mount?.(win),
  open: (win) => of(win).open?.(win),
  close: (win) => of(win).close?.(win),
  click: (event, win) => of(win).click?.(event, win) ?? false,
  submit: (event, win) => of(win).submit?.(event, win) ?? false,
  key: (event, win) => of(win).key?.(event, win) ?? false,
  input: (event, win) => of(win).input?.(event, win)
});

export { openPinIt } from "./making-pin.js";
