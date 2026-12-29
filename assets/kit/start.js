import { rollNumber } from "./roll.js";
import { afterNavigation, startReveal, useMarks } from "./reveal.js";
import { runLoader } from "./loader.js";
import { flipTo, flyTo, linkPages, openCard, rearrange } from "./moves.js";
import { openFrom } from "./view.js";
import { hero as runHero } from "./gallery.js";

const nextFrame = () => new Promise(resolve => requestAnimationFrame(() => resolve()));
const shown = element => element.getClientRects().length > 0;

/** The closest match around `from`: inside it, or inside the nearest thing around it that has one. */
function nearest(from, selector) {
  for (let node = from; node; node = node.parentElement) {
    const found = node !== from && node.matches(selector) ? node : [...node.querySelectorAll(selector)].find(shown);
    if (found) return found;
  }
  return null;
}

/** Resolves just before the browser paints what the site's own code changed inside `elements`. */
function siteChanges(elements) {
  return new Promise(resolve => {
    const done = () => { watcher.disconnect(); clearTimeout(late); resolve(nextFrame()); };
    const watcher = new MutationObserver(done), late = setTimeout(done, 900);
    for (const element of elements) watcher.observe(element, { childList: true, subtree: true, attributes: true, characterData: true });
  });
}

/**
 * Transitions around what the site does already. Each press is noticed before the site's own code
 * runs; the page as it was is remembered, and the way to what it became is played. No code of the
 * site has to change, and frameworks need nothing special.
 */
function listen(presses) {
  const busy = new WeakSet();
  let passing = false;
  const moves = {
    fly({ fly, to, how }, pressed) {
      const thing = nearest(pressed, fly), goal = [...document.querySelectorAll(to)].find(shown);
      if (thing && goal) flyTo(thing, goal, { how });
    },
    rearrange({ rearrange: lists, how }) {
      const found = [...document.querySelectorAll(lists)];
      if (found.length) rearrange(found, () => siteChanges(found), { how });
    },
    flip({ flip, axis }, pressed) {
      const found = [...document.querySelectorAll(flip)].filter(shown);
      if (found.length) flipTo(found, () => siteChanges(found), { axis });
    },
    open({ open, close = "[data-close], [aria-label*=close i], form[method=dialog] button", how }, pressed) {
      const panel = document.querySelector(open);
      if (!panel) return;
      // The site fills the panel first.
      nextFrame().then(() => {
        const { close: shut } = openCard(pressed, panel, { how, onClosed: () => panel.removeEventListener("click", leave, true) });
        function leave(event) {
          if (!event.target.closest(close)) return;
          event.preventDefault();
          event.stopPropagation();
          shut();
        }
        panel.addEventListener("click", leave, true);
      });
    },
    theme(_, pressed, event) {
      // The site's own switch has to run inside the change, so the press is held back and given again there.
      event.preventDefault();
      event.stopImmediatePropagation();
      openFrom(pressed, () => {
        passing = true;
        pressed.click();
        passing = false;
        return new Promise(resolve => setTimeout(resolve, 40));
      });
    },
  };
  const act = event => {
    if (passing || event.button || event.metaKey || event.ctrlKey || event.shiftKey) return;
    for (const [selector, move] of Object.entries(presses)) {
      const pressed = event.target.closest?.(selector);
      if (!pressed || busy.has(pressed) || pressed.disabled) continue;
      const typed = pressed.matches("textarea, input:not([type=checkbox], [type=radio], [type=range], [type=button], [type=submit])");
      if (event.type !== (typed ? "input" : pressed.matches("select, input:not([type=button], [type=submit])") ? "change" : "click")) continue;
      // A label passes its click on to its box; that is still one press.
      busy.add(pressed);
      nextFrame().then(() => busy.delete(pressed));
      const kind = Object.keys(moves).find(name => move[name]);
      if (!kind) { console.error(`web-animation: "${selector}" in presses needs one of: ${Object.keys(moves).join(", ")}.`); continue; }
      moves[kind](move, pressed, event);
    }
  };
  for (const type of ["click", "change", "input"]) document.addEventListener(type, act, true);
  return () => { for (const type of ["click", "change", "input"]) document.removeEventListener(type, act, true); };
}

/** Runs `make` for every match, now or later, and what it returned when that match is gone. */
function live(selector, content, make) {
  const running = new Map();
  const look = () => {
    running.forEach((stop, element) => { if (!element.isConnected) { running.delete(element); stop(); } });
    document.querySelectorAll(selector).forEach(element => running.has(element) || running.set(element, make(element)));
  };
  look();
  const watcher = new MutationObserver(look);
  watcher.observe(content, { childList: true, subtree: true });
  return () => { watcher.disconnect(); running.forEach(stop => stop()); };
}

/** A number that turns whenever the site changes it. It is watched, so nothing has to call anything. */
function count(element) {
  // Beside the real text, which stays the site's own and is what screen readers hear.
  const wheels = document.createElement("span");
  wheels.setAttribute("aria-hidden", "true");
  const text = () => [...element.childNodes].filter(node => node !== wheels).map(node => node.textContent).join("").trim();
  let last = text();
  const settle = () => {
    if (!wheels.isConnected) element.append(wheels);
    const words = document.createRange();
    words.setStart(element, 0);
    words.setEndBefore(wheels);
    const from = element.getBoundingClientRect(), to = words.getBoundingClientRect();
    wheels.style.left = `${to.left - from.left - element.clientLeft}px`;
    wheels.style.top = `${to.top - from.top - element.clientTop}px`;
  };
  element.classList.add("wa-counted");
  rollNumber(wheels, last);
  settle();
  const watcher = new MutationObserver(() => {
    const now = text();
    if (now === last && wheels.isConnected) return;
    if (now !== last) rollNumber(wheels, last = now);
    settle();
  });
  watcher.observe(element, { childList: true, characterData: true, subtree: true });
  return () => { watcher.disconnect(); wheels.remove(); element.classList.remove("wa-counted"); };
}

/** Paths in site.js are written as seen from site.js. */
function placed(loader, base) {
  if (!base) return loader;
  const at = path => /^(data:|blob:|\s*<)/.test(path) ? path : new URL(path, base).href;
  const out = { ...loader };
  for (const key of ["image", "svg"]) if (out[key]) out[key] = at(out[key]);
  for (const key of ["images", "assets"]) if (out[key]) out[key] = out[key].map(at);
  return out;
}

/**
 * Starts everything a site has, from one object. Call it once per full page load; it returns a clean-up.
 *
 *   start({
 *     loader:  { indicator: "fill", exit: "lift", text: "Rye" },     leave out for none
 *     hero:    { at: ".hero", shape: "spiral" },                      moving pictures, with a loader of their own
 *     marks:   { "h1": "letters", ".cards": "each tumble" },          how things enter, first come first served
 *     presses: { ".add": { fly: "img", to: ".bag" },                  what happens when something is pressed
 *                "#sort": { rearrange: ".grid" },
 *                ".billing button": { flip: ".price" },
 *                ".card": { open: "dialog" },
 *                ".theme": { theme: true } },
 *     counts:  ".bag-count",                                          numbers that roll when they change
 *     pages:   { exit: "blinds" },                                    sites of separate HTML pages
 *   })
 */
export function start(site = globalThis.waSite ?? {}, { content = document.body } = {}) {
  globalThis.waSite = site;
  const { loader, hero, marks = {}, presses = {}, counts, pages, base } = site;
  const stops = [useMarks(marks), listen(presses)];
  if (pages) linkPages(pages);
  if (counts) stops.push(live(counts, content, count));

  // A new address without a reload is the same visit: what comes is simply there.
  let path = location.pathname;
  const { pushState } = history;
  const moved = () => { if (location.pathname !== path) { path = location.pathname; afterNavigation(); } };
  history.pushState = function (...change) { pushState.apply(this, change); moved(); };
  addEventListener("popstate", moved);
  stops.push(() => { history.pushState = pushState; removeEventListener("popstate", moved); });

  // A hero loads its own pictures, so there is no second loader in front of it.
  if (hero) stops.push(live(hero.at ?? ".wa-hero", content, host => runHero(host, hero)));
  if (loader && !hero) stops.push(runLoader({ content, ...placed(loader, base) }).stop);
  else stops.push(startReveal(content));
  return () => stops.reverse().forEach(stop => stop());
}
