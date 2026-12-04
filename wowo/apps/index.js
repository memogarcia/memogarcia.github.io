// Loads every app module so each can register. os.js imports this.
import "./people.js";
import "./rooms.js";
import "./pages.js";
import "./media.js";
import "./winamp-video.js";
import "./making.js";
export { appFor, appForLabel, claimed, dispatch, mountAll } from "./registry.js";
