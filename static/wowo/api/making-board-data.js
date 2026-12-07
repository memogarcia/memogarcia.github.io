// The boards a browser starts with, the first time it opens Boards.
// After that, boards live only in this browser (see making-board-store.js).
const sky = "linear-gradient(#9fd0f5 0 45%,#c9b49a 45% 70%,#8a7356 70%)";
const sun =
  "radial-gradient(circle at 60% 35%,#ffe9a3 0 12%,transparent 13%),linear-gradient(#ffb275,#f08355)";
const warm = "linear-gradient(160deg,#ffcf8a,#ff7d6b 60%,#6b3fa0)";
const pin = (id, kind, x, y, w, r, color, rest) => ({ id, kind, x, y, w, r, color, by: null, updatedAt: 0, ...rest });
const board = (id, emoji, name, pins) => ({ id, origin: id, emoji, name, owner: null, createdAt: 0, updatedAt: 0, renamedAt: 0, from: null, pins, gone: {} });

export const SEED = [
  board("b_saved", "📥", "Saved", [
    pin("pin_s1", "sticky", 40, 40, 190, -2, "#4a85f2", {
      text: "Pin notes, photos, and links here. Use Share to send a board to a friend.",
      tint: "yellow"
    }),
    pin("pin_s2", "link", 270, 60, 230, 2, "#e8443a", {
      title: "How to make a zine",
      note: "a link from outside wowo",
      url: "https://en.wikipedia.org/wiki/Zine"
    }),
    pin("pin_s3", "song", 120, 240, 200, -3, "#ffd23f", { title: "dial tone summer", artist: "The Modems" })
  ]),
  board("b_climb", "🧗", "climbing trip", [
    pin("pin_c1", "photo", 34, 40, 150, -4, "#e8443a", { caption: "the wall!!", bg: sky }),
    pin("pin_c2", "sticky", 212, 30, 150, 3, "#4a85f2", { text: "bring: chalk, tape, snacks, kai's spare shoes" }),
    pin("pin_c3", "person", 392, 44, 212, -1.5, "#3cc552", {
      screenName: "mika.moth",
      note: "page · climbing ring",
      by: "noorlights"
    }),
    pin("pin_c4", "ticket", 60, 262, 230, 2, "#8757fb", {
      dow: "SAT",
      day: 22,
      title: "trip to the crag",
      detail: "8:00 AM · bus 14 · 3 going"
    }),
    pin("pin_c5", "link", 338, 222, 230, -2, "#e8443a", {
      title: "Beginner route guide",
      note: "a link from outside wowo",
      by: "kai_skates"
    }),
    pin("pin_c6", "photo", 120, 390, 130, -6, "#3cc552", { caption: "last time ☀️", bg: sun })
  ]),
  board("b_film", "📷", "film ideas", [
    pin("pin_f1", "photo", 40, 40, 150, -3, "#e8443a", { caption: "golden hour", bg: warm }),
    pin("pin_f2", "sticky", 230, 50, 160, 2, "#4a85f2", { text: "try shooting through a window" })
  ])
];
