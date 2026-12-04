// App modules register here. os.js asks the registry before its own generic
// handling, so an app that claims a window owns every click, key, submit and
// input inside it.
//
// An app module calls:
//   register({
//     name: "photos",
//     owns: (label) => label === "Shared photos",  // aria-label of top-level windows
//     mount(win) {},          // once at start, for each owned window already on the desk
//     open(win) {},           // each time an owned window opens
//     close(win) {},          // each time it closes
//     click(event, win) {},   // return true when handled
//     submit(event, win) {},  // return true when handled
//     key(event, win) {},     // keydown; return true when handled
//     input(event, win) {},   // input events
//   });

const apps = [];

export function register(app) {
  apps.push(app);
}

/** The app that owns this aria-label, if any. */
export function appForLabel(label) {
  return label ? apps.find((app) => app.owns(label)) : undefined;
}

/** The app that owns this top-level window, if any. */
export function appFor(win) {
  return win ? appForLabel(win.getAttribute("aria-label")) : undefined;
}

/** True when a registered app owns the window with this label. */
export const claimed = (label) => Boolean(appForLabel(label));

/** Calls `hook` on the owning app. Returns what the hook returned. */
export function dispatch(hook, win, ...args) {
  const app = appFor(win);
  if (!app?.[hook]) return false;
  try {
    return app[hook](...args, win);
  } catch (error) {
    console.error(`wowo: ${app.name}.${hook} failed`, error);
    return true;
  }
}

/** Mounts every app on the windows it owns. */
export function mountAll(windows) {
  for (const win of windows) {
    const app = appFor(win);
    if (app?.mount) {
      try {
        app.mount(win);
      } catch (error) {
        console.error(`wowo: ${app.name}.mount failed`, error);
      }
    }
  }
}
