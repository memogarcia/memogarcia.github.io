// Photos, Music and Video chat. This file registers the windows; photos.js holds
// the Photos window, photo-viewer.js the viewer, media-music.js and
// media-video.js the other two.
import { register } from "./registry.js";
import * as photos from "./photos.js";
import { viewerClick } from "./photo-viewer.js";
import { music } from "./media-music.js";
import { video, startCall as call } from "./media-video.js";

export { viewPhoto } from "./photo-viewer.js";
export const startCall = call;

const labels = [photos.PHOTOS, "Music", "Video chat with noorlights", "Photo"];
register({
  name: "media",
  owns: (label) => labels.includes(label),
  mount(w) {
    if (w.getAttribute("aria-label") === photos.PHOTOS) photos.mount(w);
  },
  open(w) {
    const label = w.getAttribute("aria-label");
    if (label === photos.PHOTOS) photos.opened(w);
    else if (label === "Music") music.open(w);
    else if (label === "Video chat with noorlights") video.open(w);
  },
  close(w) {
    const label = w.getAttribute("aria-label");
    if (label === photos.PHOTOS) photos.closed(w);
    else if (label === "Music") music.close(w);
    else if (label === "Video chat with noorlights") video.close(w);
  },
  click(event, w) {
    const label = w.getAttribute("aria-label");
    if (label === photos.PHOTOS) return photos.click(event, w);
    if (label === "Photo") return viewerClick(event, w);
    if (label === "Music") return music.click(event, w);
    if (label === "Video chat with noorlights") return video.click(event, w);
    return false;
  },
  submit(event, w) {
    return w.getAttribute("aria-label") === photos.PHOTOS ? photos.submit(event, w) : false;
  },
  key(event, w) {
    return w.getAttribute("aria-label") === photos.PHOTOS ? photos.key(event, w) : false;
  },
  input(event, w) {
    if (w.getAttribute("aria-label") === photos.PHOTOS) photos.input(event, w);
  }
});
