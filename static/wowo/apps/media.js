// Photos and Music. This file registers the windows; photos.js holds the
// Photos window, photo-viewer.js the viewer, media-music.js the Music window
// (a working Winamp 2.x).
import { register } from "./registry.js";
import * as photos from "./photos.js";
import { viewerClick } from "./photo-viewer.js";
import { music } from "./media-music.js";

export { viewPhoto } from "./photo-viewer.js";
export { nowPlaying } from "./media-music.js";

const labels = [photos.PHOTOS, "Music", "Photo"];
register({
  name: "media",
  owns: (label) => labels.includes(label),
  mount(w) {
    const label = w.getAttribute("aria-label");
    if (label === photos.PHOTOS) photos.mount(w);
    else if (label === "Music") music.mount(w);
  },
  open(w) {
    const label = w.getAttribute("aria-label");
    if (label === photos.PHOTOS) photos.opened(w);
    else if (label === "Music") music.open(w);
  },
  close(w) {
    const label = w.getAttribute("aria-label");
    if (label === photos.PHOTOS) photos.closed(w);
    else if (label === "Music") music.close(w);
  },
  click(event, w) {
    const label = w.getAttribute("aria-label");
    if (label === photos.PHOTOS) return photos.click(event, w);
    if (label === "Photo") return viewerClick(event, w);
    if (label === "Music") return music.click(event, w);
    return false;
  },
  submit(event, w) {
    return w.getAttribute("aria-label") === photos.PHOTOS ? photos.submit(event, w) : false;
  },
  key(event, w) {
    const label = w.getAttribute("aria-label");
    if (label === photos.PHOTOS) return photos.key(event, w);
    if (label === "Music") return music.key(event, w);
    return false;
  },
  input(event, w) {
    if (w.getAttribute("aria-label") === photos.PHOTOS) photos.input(event, w);
  }
});
