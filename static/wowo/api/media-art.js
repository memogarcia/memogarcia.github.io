// Drawn photos. Every picture in the preview is a CSS background, so nothing
// is downloaded and a photo can be shown at any size. The real server returns
// image URLs here instead (`art` becomes `url`).
//
// Scenes are built from four small pieces: a sun, stars, peaks (triangles,
// for hills, trees and tents) and blocks (rectangles, for buildings and
// water). Sizes are fractions of the picture, so a scene looks the same as a
// thumbnail and full size.

const sun = (x, y, r, c = "#fff3c4") =>
  `radial-gradient(circle at ${x}% ${y}%, ${c} 0 ${r}%, ${c}55 ${r + 0.5}% ${r * 2}%, transparent ${r * 2 + 0.5}%)`;
const star = (x, y, c = "#ffffff") =>
  `radial-gradient(circle at ${x}% ${y}%, ${c} 0 0.7%, transparent 1.3%)`;
const spot = (x, y, r, c) =>
  `radial-gradient(circle at ${x}% ${y}%, ${c} 0 ${r}%, transparent ${r + 0.8}%)`;
const place = (left, size) => (size >= 1 ? 0 : (left / (1 - size)) * 100);
/**
 * A triangle: `left` and `width` are fractions of the picture, `height` is a
 * percent. It is a tiny SVG stretched to fit, so it keeps a clean tip at any size.
 */
const TRIANGLE = encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100' preserveAspectRatio='none'><path d='M0 100L50 0L100 100Z' fill='COLOR'/></svg>`
);
const peak = (left, width, height, c) =>
  `url("data:image/svg+xml,${TRIANGLE.replace("COLOR", encodeURIComponent(c))}") ${place(left, width)}% 100% / ${width * 100}% ${height}% no-repeat`;
/** A rectangle standing on the bottom edge. */
const block = (left, width, height, c) =>
  `linear-gradient(${c}, ${c}) ${place(left, width)}% 100% / ${width * 100}% ${height}% no-repeat`;
const sky = (...stops) => `linear-gradient(${stops.join(", ")})`;
const join = (...parts) => parts.join(", ");

export const ART = [
  // 0-7: the first scenes, kept in this order because seeded photos point at them
  "linear-gradient(160deg, #ffcf8a, #ff7d6b 60%, #6b3fa0)",
  "radial-gradient(circle at 70% 30%, #fff6c9 0 7%, transparent 8%), linear-gradient(#1b2350, #3b3f8f 70%, #c98bb9)",
  "radial-gradient(ellipse at 50% 100%, #4f9a5a 0 45%, transparent 46%), linear-gradient(#d4ebc8, #8cc79a)",
  "linear-gradient(#9fd0f5 0 55%, #e9d6a8 55%)",
  "radial-gradient(circle at 30% 40%, #ffe9a3 0 11%, transparent 12%), linear-gradient(#0f1533, #23306e)",
  "radial-gradient(circle at 50% 60%, #ffd2e1 0 18%, transparent 19%), linear-gradient(#e86a92, #7b3fa8)",
  "linear-gradient(#f6e7b4 0 40%, #7fb6d9 40% 70%, #3f6f8f 70%)",
  "radial-gradient(ellipse at 20% 100%, #2f6b4f 0 40%, transparent 41%), linear-gradient(#ffd9a0, #f08a5d)",
  // 8 mountain sunrise
  join(
    sun(70, 34, 6, "#fff1c1"),
    peak(-0.12, 0.8, 50, "#26335c"),
    peak(0.3, 0.9, 64, "#3a4a7e"),
    peak(0.62, 0.6, 38, "#2a3a68"),
    sky("#ff9d7a", "#ffd6a0 55%", "#a9c4e8")
  ),
  // 9 city at night
  join(
    star(12, 12),
    star(34, 20),
    star(58, 9),
    star(90, 18),
    sun(80, 24, 4, "#fff6d0"),
    block(0.04, 0.14, 46, "#10152f"),
    block(0.2, 0.12, 62, "#1a2147"),
    block(0.34, 0.16, 38, "#0d1228"),
    block(0.5, 0.13, 70, "#1d2350"),
    block(0.65, 0.17, 44, "#141a3b"),
    block(0.82, 0.14, 56, "#1a2147"),
    spot(26, 70, 1.4, "#ffe08a"),
    spot(56, 62, 1.4, "#ffe08a"),
    spot(72, 78, 1.4, "#ffe08a"),
    spot(88, 70, 1.4, "#ffe08a"),
    sky("#0b0f2a", "#2b3170 68%", "#6a4a8c")
  ),
  // 10 beach at sunset
  join(
    sun(50, 56, 8, "#fff4c6"),
    "repeating-linear-gradient(0deg, #ffffff30 0 2px, transparent 2px 10px) 0 100% / 100% 36% no-repeat",
    block(0, 1, 36, "#2f7fa0"),
    sky("#ff8f6b", "#ffc58a 62%")
  ),
  // 11 pine forest
  join(
    peak(0.0, 0.26, 62, "#17442f"),
    peak(0.18, 0.3, 74, "#1c4f35"),
    peak(0.4, 0.26, 58, "#17442f"),
    peak(0.58, 0.32, 80, "#1c4f35"),
    peak(0.8, 0.26, 60, "#17442f"),
    peak(0.08, 0.3, 46, "#2c7a4d"),
    peak(0.5, 0.3, 44, "#2c7a4d"),
    block(0, 1, 10, "#133726"),
    sky("#d7efdb", "#9bd3a8 65%", "#5ea56f")
  ),
  // 12 skate bowl at dusk
  join(
    "radial-gradient(circle at 50% 0%, transparent 0 40%, #8a8ea6 40.5% 46%, transparent 46.5%) 0 100% / 100% 72% no-repeat",
    block(0, 1, 26, "#6f7388"),
    sun(78, 30, 5, "#ffe3a8"),
    sky("#ff7aa0", "#ffa86b 58%", "#ffd49a")
  ),
  // 13 birthday cake
  join(
    spot(50, 33, 1.6, "#ffb13b"),
    block(0.485, 0.03, 20, "#ffe08a"),
    spot(50, 66, 14, "#fff7f9"),
    spot(50, 74, 24, "#ffc2d4"),
    spot(50, 82, 34, "#fdf2e4"),
    sky("#ffe9f1", "#f7b6cc")
  ),
  // 14 dumplings on a plate
  join(
    spot(36, 52, 11, "#fff5df"),
    spot(56, 46, 11, "#fff0cf"),
    spot(48, 66, 11, "#fff8e8"),
    spot(66, 64, 11, "#ffeccb"),
    spot(50, 56, 38, "#5fb4b7"),
    sky("#d6f0ef", "#9fd6d4")
  ),
  // 15 garden flowers
  join(
    spot(18, 42, 5, "#ff7aa2"),
    spot(32, 58, 5.5, "#ffd23f"),
    spot(48, 36, 6, "#ff9e5e"),
    spot(64, 56, 5.5, "#ff7aa2"),
    spot(80, 40, 5, "#fff3a8"),
    spot(26, 78, 4.5, "#ffd23f"),
    spot(58, 80, 5, "#ff9e5e"),
    spot(86, 72, 4.5, "#ff7aa2"),
    sky("#8fcf9f", "#4f9a5a")
  ),
  // 16 lake and hills
  join(
    sun(24, 24, 5, "#fffbe0"),
    block(0, 1, 34, "#5e8fb5"),
    peak(-0.1, 0.7, 58, "#3f7a62"),
    peak(0.38, 0.8, 70, "#2f6b4f"),
    sky("#bfe0f5", "#e6f2f7 55%")
  ),
  // 17 stars over the roof
  join(
    star(10, 14),
    star(22, 30),
    star(35, 10),
    star(47, 24),
    star(60, 14),
    star(72, 34),
    star(84, 12),
    star(92, 28),
    star(16, 46),
    star(54, 44),
    block(0, 1, 18, "#0b0e22"),
    block(0.1, 0.3, 28, "#12163a"),
    sky("#0c0f2c", "#2a2468 70%", "#5b3d8f")
  ),
  // 18 golden dunes
  join(
    sun(68, 30, 9, "#fff0bd"),
    "radial-gradient(ellipse at 20% 118%, #d98f4e 0 55%, transparent 56%)",
    "radial-gradient(ellipse at 85% 120%, #c9783a 0 60%, transparent 61%)",
    sky("#ffcf8a", "#ffe9bd 70%")
  ),
  // 19 rainy window
  join(
    "repeating-linear-gradient(100deg, #ffffff22 0 1px, transparent 1px 8px)",
    spot(22, 64, 8, "#ffd9a066"),
    spot(48, 70, 7, "#ff9fb866"),
    spot(74, 60, 9, "#9fd6ff66"),
    sky("#5b6b86", "#8795ad 60%", "#b9c3d4")
  ),
  // 20 tents at the crag
  join(
    sun(82, 22, 5, "#fff6d0"),
    peak(0.1, 0.34, 40, "#e8643c"),
    peak(0.5, 0.3, 34, "#f0b429"),
    block(0, 1, 22, "#5a7a4a"),
    peak(-0.1, 0.9, 60, "#5b6f9a"),
    sky("#ffb6a0", "#ffe0b0 62%")
  ),
  // 21 bus ride home
  join(
    spot(18, 40, 4, "#ffe08a"),
    spot(38, 36, 4, "#ffe08a"),
    spot(58, 42, 4, "#ffe08a"),
    spot(78, 38, 4, "#ffe08a"),
    block(0, 1, 40, "#2a2f57"),
    sky("#3a3f78", "#7a5aa0 60%", "#f08a8a")
  ),
  // 22 snowy hill
  join(
    sun(30, 24, 5, "#ffffff"),
    "radial-gradient(ellipse at 25% 125%, #ffffff 0 52%, transparent 53%)",
    "radial-gradient(ellipse at 92% 125%, #e4eefa 0 48%, transparent 49%)",
    peak(0.3, 0.7, 72, "#a9bfd9"),
    peak(0.0, 0.5, 52, "#c4d5e8"),
    sky("#bcd4ee", "#e9f1fa 60%")
  ),
  // 23 pink sky, wire and birds
  join(
    "linear-gradient(#2a2f57, #2a2f57) 0 62% / 100% 1px no-repeat",
    spot(30, 58, 1.8, "#2a2f57"),
    spot(52, 62, 1.8, "#2a2f57"),
    spot(71, 61, 1.8, "#2a2f57"),
    sky("#8ec5ff", "#ffc2e0 70%", "#ffd9b8")
  )
];

/** A scene by number, so seeds and simulated friends can point at one. */
export const art = (n) => ART[n % ART.length];
