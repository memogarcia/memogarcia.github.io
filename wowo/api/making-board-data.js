import { newId } from "./making.js";

export const BOARDS = [
  {
    id: "b_saved",
    emoji: "📥",
    name: "Saved",
    section: "mine",
    owner: "june.bug",
    members: ["june.bug"],
    older: 29
  },
  {
    id: "b_climb",
    emoji: "🧗",
    name: "climbing trip",
    section: "mine",
    owner: "june.bug",
    members: ["june.bug", "kai_skates", "noorlights"],
    older: 3,
    recent: true
  },
  {
    id: "b_film",
    emoji: "📷",
    name: "film ideas",
    section: "mine",
    owner: "june.bug",
    members: ["june.bug"],
    older: 11
  },
  {
    id: "b_food",
    emoji: "🍜",
    name: "recipes to try",
    section: "mine",
    owner: "june.bug",
    members: ["june.bug"],
    older: 18
  },
  {
    id: "b_pages",
    emoji: "🎨",
    name: "page ideas",
    section: "mine",
    owner: "june.bug",
    members: ["june.bug"],
    older: 4
  },
  {
    id: "b_mom",
    emoji: "🎂",
    name: "mom's birthday",
    section: "shared",
    owner: "Mom",
    members: ["Mom", "june.bug", "grandpa_jo"],
    older: 2
  }
];
const sky = "linear-gradient(#9fd0f5 0 45%,#c9b49a 45% 70%,#8a7356 70%)";
const sun =
  "radial-gradient(circle at 60% 35%,#ffe9a3 0 12%,transparent 13%),linear-gradient(#ffb275,#f08355)";
const warm = "linear-gradient(160deg,#ffcf8a,#ff7d6b 60%,#6b3fa0)";
export const pin = (kind, x, y, w, r, color, rest) => ({
  id: newId("pin"),
  kind,
  x,
  y,
  w,
  r,
  color,
  by: null,
  ...rest
});
export const PINS = {
  b_saved: [
    pin("sticky", 40, 40, 160, -2, "#4a85f2", {
      text: "look at these when i have a quiet hour"
    }),
    pin("link", 250, 60, 230, 2, "#e8443a", {
      title: "How to make a zine",
      note: "a link from outside wowo",
      by: "june.bug"
    }),
    pin("song", 120, 230, 200, -3, "#ffd23f", {
      title: "dial tone summer",
      artist: "The Modems"
    })
  ],
  b_climb: [
    pin("photo", 34, 40, 150, -4, "#e8443a", {
      caption: "the wall!!",
      bg: sky
    }),
    pin("sticky", 212, 30, 150, 3, "#4a85f2", {
      text: "bring: chalk, tape, snacks, kai's spare shoes"
    }),
    pin("person", 392, 44, 212, -1.5, "#3cc552", {
      screenName: "mika.moth",
      note: "page · climbing ring",
      by: "noorlights"
    }),
    pin("ticket", 60, 262, 230, 2, "#8757fb", {
      dow: "SAT",
      day: 22,
      title: "trip to the crag",
      detail: "8:00 AM · bus 14 · 3 going"
    }),
    pin("link", 338, 222, 230, -2, "#e8443a", {
      title: "Beginner route guide",
      note: "a link from outside wowo",
      by: "kai_skates"
    }),
    pin("song", 404, 372, 200, 3, "#ffd23f", {
      title: "dial tone summer",
      artist: "The Modems"
    }),
    pin("photo", 120, 390, 130, -6, "#3cc552", {
      caption: "last time ☀️",
      bg: sun
    })
  ],
  b_film: [
    pin("photo", 40, 40, 150, -3, "#e8443a", {
      caption: "golden hour",
      bg: warm
    }),
    pin("sticky", 230, 50, 160, 2, "#4a85f2", {
      text: "try shooting through a window"
    }),
    pin("person", 120, 250, 212, -1, "#3cc552", {
      screenName: "leo_draws",
      note: "page · film photo ring",
      by: "leo_draws"
    })
  ],
  b_food: [
    pin("sticky", 40, 40, 170, -2, "#4a85f2", {
      text: "miso ramen. needs: miso, eggs, green onion"
    }),
    pin("link", 260, 70, 230, 2, "#e8443a", {
      title: "Easy dumpling folds",
      note: "a link from outside wowo",
      by: "june.bug"
    }),
    pin("person", 80, 250, 212, -1, "#3cc552", {
      screenName: "mochi.exe",
      note: "page · dumpling club",
      by: "june.bug"
    })
  ],
  b_pages: [
    pin("sticky", 50, 50, 170, 2, "#4a85f2", {
      text: "try a night sky background"
    }),
    pin("person", 270, 80, 212, -2, "#3cc552", {
      screenName: "noorlights",
      note: "page · love the stars",
      by: "june.bug"
    })
  ],
  b_mom: [
    pin("ticket", 50, 50, 230, -2, "#8757fb", {
      dow: "SUN",
      day: 30,
      title: "mom's birthday dinner",
      detail: "6:30 PM · at grandpa's"
    }),
    pin("sticky", 330, 60, 170, 3, "#4a85f2", {
      text: "ideas: a plant, a scarf, a mix of her songs",
      by: "grandpa_jo"
    }),
    pin("photo", 110, 270, 150, -4, "#e8443a", {
      caption: "mom, 1999",
      bg: sun
    })
  ]
};
