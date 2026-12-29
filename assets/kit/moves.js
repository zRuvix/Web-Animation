import { glide, mix, prefersLess, readStyle, span } from "./curves.js";
import { exits, fitScreen } from "./exits.js";
import { afterNavigation } from "./reveal.js";
import { letters } from "./text.js";

/*
 * Transitions for things people press: they lift, turn over and land in their new place.
 * Every one takes your own change to the page and plays the way from before to after, so
 * the page is always right, even if the motion is off or cut short.
 */
const mid = box => [box.left + box.width / 2, box.top + box.height / 2];
const settled = animation => animation.finished.catch(() => {});

/** A layer over everything, dialogs included, for things in flight. */
function openAir() {
  const air = document.createElement("div");
  air.className = "wa-air";
  air.setAttribute("aria-hidden", "true");
  document.body.append(air);
  if (air.showPopover) {
    air.popover = "manual";
    air.showPopover();
  }
  return air;
}

/** A copy with its canvases drawn, which a clone alone leaves empty. */
function clone(element) {
  const copy = element.cloneNode(true);
  const from = element.matches("canvas") ? [element] : element.querySelectorAll("canvas");
  const to = copy.matches("canvas") ? [copy] : copy.querySelectorAll("canvas");
  from.forEach((canvas, i) => canvas.width && canvas.height && to[i].getContext("2d")?.drawImage(canvas, 0, 0));
  return copy;
}

/** A still copy that keeps its look anywhere on the page, whatever its styles depend on. */
function picture(element, box = element.getBoundingClientRect()) {
  const copy = clone(element);
  const from = [element, ...element.querySelectorAll("*")];
  const to = [copy, ...copy.querySelectorAll("*")];
  from.forEach((node, i) => {
    const css = getComputedStyle(node), target = to[i];
    let look = "";
    for (const name of css) if (!/^(animation|transition|view-transition|-webkit-locale|inline-size|block-size|(min|max)-|inset-|margin-(block|inline)|perspective-origin|transform-origin)/.test(name)) look += `${name}:${css.getPropertyValue(name)};`;
    target.style.cssText = look;
    target.style.animation = target.style.transition = "none";
    target.removeAttribute("id");
    target.removeAttribute("data-wa");
    if (node instanceof HTMLImageElement) target.decoding = "sync";
  });
  Object.assign(copy.style, {
    position: "absolute", left: `${box.left}px`, top: `${box.top}px`, right: "auto", bottom: "auto", margin: 0, boxSizing: "border-box",
    width: `${box.width}px`, height: `${box.height}px`, transform: "none", visibility: "visible", opacity: 1,
  });
  return copy;
}

/**
 * Keyframes for an element whose own place is `base`, going from one box to another.
 * `turns` counts half turns. The face always looks at the viewer: it changes sides while it is
 * edge-on, so text is never seen backwards. `swap` gives the moment that happens.
 */
function flight(base, from, to, { turns = 1, axis = "X", rise, grow = .1, steep = 2.65 } = {}) {
  const [bx, by] = mid(base), [fx, fy] = mid(from), [tx, ty] = mid(to);
  const far = Math.hypot(tx - fx, ty - fy);
  rise ??= Math.min(150, 26 + far * .2);
  const way = tx < fx ? -1 : 1;
  const between = (a, b, p) => a + (b - a) * p;
  const at = (t, side = 0) => {
    const p = glide(t, steep);
    // A small dip before it leaves, then an arc.
    const y = between(fy, ty, p) - Math.sin(Math.PI * p) * rise + Math.sin(Math.PI * span(t, 0, .22)) * Math.min(7, rise * .12);
    const lift = 1 + Math.sin(Math.PI * p) * grow;
    const raw = turns * 180 * glide(span(t, .06, .94), steep * .85);
    let angle = ((raw + 90) % 180 + 180) % 180 - 90;
    if (side) angle = side * 90;
    const lean = Math.sin(Math.PI * 2 * p) * Math.min(7, far * .02) * way;
    return `translate(${(between(fx, tx, p) - bx).toFixed(2)}px, ${(y - by).toFixed(2)}px) perspective(1100px) rotate(${lean.toFixed(2)}deg) rotate${axis}(${(axis === "X" ? angle : angle * way).toFixed(2)}deg) scale(${(between(from.width, to.width, p) / base.width * lift).toFixed(4)}, ${(between(from.height, to.height, p) / base.height * lift).toFixed(4)})`;
  };
  const steps = 36, frames = [];
  let swap = .5, before = 0;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const half = Math.floor((turns * 180 * glide(span(t, .06, .94), steep * .85) + 90) / 180);
    if (half > before) {
      const offset = (i - .5) / steps;
      if (before === 0) swap = offset;
      frames.push({ offset, transform: at(offset, 1) }, { offset, transform: at(offset, -1) });
      before = half;
    }
    frames.push({ offset: t, transform: at(t) });
  }
  return { frames, swap, far };
}

const looks = {
  flip: { turns: 2, axis: "X" }, // up and over, end on end
  spin: { turns: 2, axis: "Y" }, // around like a coin
  toss: { turns: 4, axis: "X", rise: 170, grow: .16 },
  slide: { turns: 0, grow: .04 },
};
/** Longer trips take longer, but not in proportion. */
const tripMs = (far, speed) => Math.min(980, 430 + far * .55) * speed;

/**
 * Sends a copy of `element` to `target`, where it shrinks in: into the bag, the inbox, the
 * favourites. The original stays. Change the count when the promise resolves.
 *   await flyTo(photo, bagButton, { how: "flip" })     how: flip | spin | toss | slide
 * @param {Element} element
 * @param {Element} target
 * @param {{ how?: string }} [options]
 */
export async function flyTo(element, target, { how = "flip" } = {}) {
  if (prefersLess()) return;
  const { speed, spring, steep } = readStyle();
  const from = element.getBoundingClientRect(), goal = target.getBoundingClientRect();
  const size = Math.min(1, Math.max(14, Math.min(goal.width, goal.height) * .55) / Math.max(from.width, from.height));
  const [x, y] = mid(goal);
  const to = { left: x - from.width * size / 2, top: y - from.height * size / 2, width: from.width * size, height: from.height * size };
  const air = openAir(), copy = air.appendChild(picture(element, from));
  // The arc stays on the screen: a bag at the very top leaves little room above it.
  const look = looks[how] ?? looks.flip, [, high] = mid(from), way = y - high;
  let rise = look.rise ?? Math.min(150, 26 + Math.hypot(x - mid(from)[0], way) * .2);
  if (from.top > 0) for (let p = .1; p < .95; p += .1) rise = Math.min(rise, Math.max(0, (high + way * p - from.height * (1 + (size - 1) * p) / 2 - 6) / Math.sin(Math.PI * p)));
  const { frames, far } = flight(from, from, to, { steep, ...look, rise });
  const duration = tripMs(far, speed);
  copy.animate({ opacity: [1, 1, 0], offset: [0, .9, 1] }, { duration, fill: "forwards" });
  await settled(copy.animate(frames, { duration, fill: "forwards" }));
  air.remove();
  // The target gives a little as it catches.
  target.animate({ scale: [".86", "1"] }, { duration: 460 * speed, easing: spring });
}

/** What makes an item itself, for lists that are built again instead of moved. */
const nameOf = item => item.dataset.key || item.dataset.id || item.id || item.querySelector("a[href]")?.href || item.querySelector("img")?.src || item.textContent.trim().replace(/\s+/g, " ").slice(0, 120);

/** What items had before they were raised above the rest. */
const lifts = new WeakMap();

/**
 * Plays any change of order or place: sort, filter, shuffle, a card moving to another list.
 * Each item lifts, turns over and lands where it now belongs. New ones turn up, old ones turn away.
 *   rearrange([todo, done], () => done.append(card))
 * @param {Element | Element[]} containers
 * @param {() => unknown} change must have updated the page when it returns or resolves
 * @param {{ how?: string }} [options] how: flip | spin | toss | slide
 */
export async function rearrange(containers, change, { how = "flip" } = {}) {
  if (prefersLess()) return void await change();
  const { speed, spring, step, steep } = readStyle();
  const lists = [containers].flat();
  const items = () => lists.flatMap(list => [...list.children]).filter(item => item.getClientRects().length);
  const seen = box => box.bottom > -80 && box.top < innerHeight + 80;
  // Where things look to be right now, even halfway through an earlier move.
  const home = new Map(items().map(item => [item, item.parentElement]));
  const before = new Map(items().map(item => [item, item.getBoundingClientRect()]));
  // Any of them may be about to go, so each leaves a plain clone; only those that do go are drawn.
  const clones = new Map([...before].filter(([, box]) => seen(box)).slice(0, 80).map(([item]) => [item, clone(item)]));
  await change();
  before.forEach((_, item) => item.getAnimations().filter(animation => animation.id === "wa-move").forEach(animation => animation.cancel()));

  const now = items(), moves = [], over = [];
  // This is their way in, so they don't get another entrance.
  now.forEach(item => { item.dataset.waInstant = item.dataset.waOn = ""; });
  // Built again from nothing? Then each new one takes the place of the old one it stands for.
  if (now.length && !now.some(item => before.has(item))) {
    const old = new Map([...before.keys()].map(item => [nameOf(item), item]));
    now.forEach(item => {
      const same = old.get(nameOf(item));
      if (!same || !before.has(same)) return;
      before.set(item, before.get(same));
      home.set(item, home.get(same));
      before.delete(same);
      clones.delete(same);
    });
  }
  now.forEach(item => {
    const from = before.get(item), to = item.getBoundingClientRect();
    if (!from) return moves.push([item, [{ opacity: 0, transform: "perspective(700px) rotateX(-90deg)" }, { opacity: 1, transform: "perspective(700px)" }], 520, spring]);
    if (Math.abs(from.left - to.left) + Math.abs(from.top - to.top) + Math.abs(from.width - to.width) < 1 || !(seen(from) || seen(to))) return;
    // Between lists, only what changes list turns over; its neighbours just close the gap.
    const moved = home.get(item) !== item.parentElement;
    const look = lists.length > 1 && !moved ? looks.slide : looks[how] ?? looks.flip;
    if (moved) over.push(item);
    const { frames, far } = flight(to, from, to, { steep, ...look, rise: look === looks.slide ? 0 : Math.min(46, 14 + Math.hypot(from.left - to.left, from.top - to.top) * .12) });
    moves.push([item, frames, tripMs(far, 1), "linear"]);
  });
  // It passes over everything else on its way.
  over.forEach(item => {
    if (!lifts.has(item)) lifts.set(item, [item.style.position, item.style.zIndex]);
    if (getComputedStyle(item).position === "static") item.style.position = "relative";
    item.style.zIndex = 9;
  });
  const gone = [...clones].filter(([item]) => !now.includes(item)).map(([item, stand]) => {
    // It stands in its old list for a moment, to be styled like the others there.
    const box = before.get(item);
    Object.assign(stand.style, { width: `${box.width}px`, height: `${box.height}px`, boxSizing: "border-box" });
    home.get(item).append(stand);
    const copy = picture(stand, box);
    stand.remove();
    return copy;
  });
  const air = gone.length ? openAir() : null;
  const leaving = gone.map((copy, i) => {
    air.append(copy);
    return settled(copy.animate({ transform: ["perspective(700px)", "perspective(700px) rotateX(90deg)"], opacity: [1, 1, 0] }, { duration: 260 * speed, delay: i * step * .4, easing: "ease-in", fill: "both" }));
  });
  const gap = Math.min(step * .5, 260 / Math.max(1, moves.length));
  const moving = moves.map(([item, frames, ms, easing], i) => {
    const animation = item.animate(frames, { id: "wa-move", duration: ms * speed, delay: i * gap * speed, easing, fill: "backwards" });
    return settled(animation);
  });
  await Promise.all([...leaving, ...moving]);
  moves.forEach(([item]) => {
    // Pressed again meanwhile: the later move puts it back.
    if (!lifts.has(item) || item.getAnimations().some(animation => animation.id === "wa-move")) return;
    [item.style.position, item.style.zIndex] = lifts.get(item);
    lifts.delete(item);
  });
  air?.remove();
}

const flips = new WeakMap();

/**
 * Turns something over in place, with the new content on its other side: monthly to yearly
 * prices, a question to its answer, one language to another. Give a list and they go in a wave.
 *   flipTo(cards, () => showYearly())
 * @param {Element | Iterable<Element>} elements
 * @param {() => unknown} change must have updated the page when it returns or resolves
 * @param {{ axis?: "X" | "Y" }} [options]
 */
export async function flipTo(elements, change, { axis = "X" } = {}) {
  if (prefersLess()) return void await change();
  const { speed, spring, step } = readStyle();
  const list = elements instanceof Element ? [elements] : [...elements];
  const old = list.map(element => picture(element));
  await change();
  const air = openAir(), turn = angle => `perspective(900px) rotate${axis}(${angle}deg)`;
  await Promise.all(list.map(async (element, i) => {
    const delay = i * step * speed, half = 210 * speed;
    const copy = air.appendChild(old[i]);
    // Pressed again before it had turned: this turn takes over.
    flips.get(element)?.();
    // The new side waits edge-on until the old one has turned away.
    const arriving = element.animate({ transform: [turn(-90), turn(0)] }, { duration: 560 * speed, delay: delay + half, easing: spring, fill: "backwards" });
    const going = copy.animate({ transform: [turn(0), turn(90)] }, { duration: half, delay, easing: "cubic-bezier(.5, 0, .9, .5)", fill: "both" });
    const landed = settled(arriving);
    flips.set(element, () => { arriving.cancel(); going.cancel(); copy.remove(); });
    await settled(going);
    copy.remove();
    await landed;
  }));
  air.remove();
}

/**
 * Picks up a card, turns it over and lays it down as a large panel; closing puts it back.
 * `panel` should be a <dialog>: it brings keyboard focus, Escape and the page behind it with it.
 *   const open = openCard(card, dialog);   …   open.close()
 * @param {Element} card
 * @param {HTMLElement} panel a <dialog>, or anything with the `hidden` attribute
 * @param {{ how?: "flip" | "spin" | "grow", onClosed?: () => void }} [options]
 * @returns {{ opened: Promise<void>, close: () => Promise<void> }}
 */
export function openCard(card, panel, { how = "flip", onClosed } = {}) {
  const dialog = panel instanceof HTMLDialogElement;
  const less = prefersLess();
  const { speed, steep, glide: ease } = readStyle();
  const shape = how === "grow" ? { turns: 0, rise: 0, grow: 0 } : { turns: 1, axis: how === "spin" ? "Y" : "X", rise: 40, grow: .05 };
  let running = [], closing = null, air = null;

  const show = () => { if (!dialog) panel.hidden = false; else if (!panel.open) panel.showModal(); };
  const hide = () => { if (dialog) panel.close(); else panel.hidden = true; };

  /** The card shows again, and has the keyboard focus back. */
  const release = () => {
    card.style.visibility = "";
    if (!document.activeElement || document.activeElement === document.body || panel.contains(document.activeElement)) card.focus?.({ preventScroll: true });
  };

  /** Card and panel fly the same way, back to back; whichever faces the viewer is shown. */
  function fly(back) {
    const small = card.getBoundingClientRect(), large = panel.getBoundingClientRect();
    air = openAir();
    card.style.visibility = "";
    const copy = air.appendChild(picture(card, small));
    card.style.visibility = "hidden";
    const front = flight(small, small, large, { steep, ...shape }), rear = flight(large, small, large, { steep, ...shape });
    const duration = tripMs(Math.max(front.far, large.width - small.width), speed) * (back ? .85 : 1);
    const timing = { duration, fill: "both", direction: back ? "reverse" : "normal" };
    const cut = shape.turns ? [front.swap, front.swap] : [.3, .62];
    running = [
      copy.animate(front.frames, timing), panel.animate(rear.frames, timing),
      copy.animate([{ opacity: 1 }, { opacity: 1, offset: cut[0] }, { opacity: 0, offset: cut[1] }, { opacity: 0 }], timing),
      panel.animate([{ opacity: 0 }, { opacity: 0, offset: cut[0] }, { opacity: 1, offset: cut[1] }, { opacity: 1 }], timing),
    ];
    if (dialog) running.push(panel.animate({ opacity: [0, 1] }, { ...timing, easing: ease, pseudoElement: "::backdrop" }));
    return Promise.all(running.map(settled));
  }
  const tidy = () => {
    running.forEach(animation => animation.cancel());
    running = [];
    air?.remove();
    air = null;
  };

  show();
  const opened = less ? Promise.resolve() : fly(false).then(() => { if (!closing) tidy(); });

  function close() {
    return closing ??= (async () => {
      panel.removeEventListener("cancel", onCancel);
      panel.removeEventListener("click", onPress);
      if (!less) {
        if (running.length) {
          // Closed while still opening: go back the way it came.
          running.forEach(animation => animation.reverse());
          await Promise.all(running.map(settled));
        } else await fly(true);
      }
      card.style.visibility = "";
      hide();
      tidy();
      release();
      onClosed?.();
    })();
  }
  // Closed some other way, such as a form inside it: the card still comes back.
  panel.addEventListener("close", function onClose() {
    if (dialog && panel.open) return; // The last word of an earlier opening.
    panel.removeEventListener("close", onClose);
    if (closing) return;
    panel.removeEventListener("cancel", onCancel);
    panel.removeEventListener("click", onPress);
    closing = Promise.resolve();
    tidy();
    release();
    onClosed?.();
  });
  const onCancel = event => { event.preventDefault(); close(); };
  // On a dialog, a press outside its box lands on the dialog itself.
  const onPress = event => {
    if (!dialog || event.target !== panel) return;
    const box = panel.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) close();
  };
  panel.addEventListener("cancel", onCancel);
  panel.addEventListener("click", onPress);
  return { opened, close };
}

/** Shows a hidden menu, message or drawer with any entrance: comeIn(menu, "drop"). */
export function comeIn(element, kind = "rise") {
  departing.delete(element);
  element.getAnimations({ subtree: true }).forEach(animation => animation.cancel());
  element.hidden = false;
  element.style.removeProperty("--wa-spring");
  element.style.removeProperty("--wa-glide");
  element.dataset.wa = kind;
  element.style.setProperty("--wa-delay", "0ms");
  delete element.dataset.waOn;
  void element.offsetWidth;
  element.dataset.waOn = "";
}

const departing = new WeakSet();
/** Sends it out the way it came in, a little faster, and hides it. */
export async function goOut(element) {
  if (element.hidden || departing.has(element)) return;
  const entrance = () => element.getAnimations({ subtree: true }).filter(animation => animation.animationName?.startsWith("wa-"));
  if (!prefersLess() && element.dataset.waOn !== undefined) {
    departing.add(element);
    let animations = entrance().filter(animation => animation.playState === "running");
    if (!animations.length) {
      // Played backwards, an ease-out becomes a gentle start and a quick finish.
      element.style.setProperty("--wa-spring", "ease-out");
      element.style.setProperty("--wa-glide", "ease-out");
      delete element.dataset.waOn;
      void element.offsetWidth;
      element.dataset.waOn = "";
      animations = entrance();
    } // Otherwise it was still arriving, and turns back from where it is.
    animations.forEach(animation => { animation.effect.updateTiming({ fill: "both" }); animation.updatePlaybackRate(1.7); animation.reverse(); });
    await Promise.all(animations.map(settled));
    element.style.removeProperty("--wa-spring");
    element.style.removeProperty("--wa-glide");
    if (!departing.delete(element)) return; // Shown again meanwhile.
  }
  element.hidden = true;
  delete element.dataset.waOn;
}

/** The loader's openings, used as a cover that closes and opens again. */
function makeCover(exit, text) {
  const cover = document.createElement("div");
  cover.className = "wa-turn";
  cover.setAttribute("aria-hidden", "true");
  const canvas = cover.appendChild(document.createElement("canvas"));
  // The next page may have other colours; this cover keeps the ones it was made with.
  const look = readStyle();
  cover.style.color = mix(look.ink, look.ink, 0);
  document.body.append(cover);
  const { ctx, width, height } = fitScreen(canvas);
  const way = (exits[exit] ?? exits.tiles)(width, height, look);
  const label = document.createElement("div");
  if (text) {
    label.className = "wa-stage wa-words";
    label.style.inset = "0";
    label.style.placeItems = "center";
    label.style.fontSize = "clamp(34px, 6vw, 60px)";
    cover.append(label);
  }
  const say = () => {
    if (!text) return;
    const line = document.createElement("span");
    line.append(letters(text).fragment);
    label.append(line);
  };
  const play = (closing, ms) => new Promise(resolve => {
    const start = performance.now();
    (function frame(now) {
      const p = span(now, start, start + ms);
      ctx.clearRect(0, 0, width, height);
      const t = way.ms * (closing ? 1 - p : p);
      if (t < way.ms) way.draw(ctx, t);
      if (p < 1) requestAnimationFrame(frame); else resolve();
    })(start);
  });
  return {
    close: () => play(true, way.ms * .72).then(say),
    shut() { way.draw(ctx, 0); say(); },
    async open() {
      label.firstElementChild?.classList.add("wa-leave");
      await play(false, way.ms);
      cover.remove();
    },
    remove: () => cover.remove(),
  };
}

let turning = null;
/**
 * Changes the page or view behind a cover: it closes, you change things, it opens.
 *   turnPage(() => router.push("/work"), { exit: "blinds", text: "Work" })
 * @param {() => unknown} change resolves when the new page is there
 * @param {{ exit?: string, text?: string }} [options]
 */
export function turnPage(change, { exit = "tiles", text = "" } = {}) {
  if (prefersLess()) return Promise.resolve(change());
  // A second press while it turns waits for the first.
  return turning = Promise.resolve(turning).catch(() => {}).then(async () => {
    const cover = makeCover(exit, text);
    try {
      await cover.close();
      afterNavigation();
      const waited = performance.now();
      await change();
      if (text) await new Promise(resolve => setTimeout(resolve, Math.max(0, 480 - (performance.now() - waited))));
      await cover.open();
    } finally { cover.remove(); }
  });
}

/**
 * For sites of separate HTML pages: links inside the site close the cover, and the next page
 * opens it. Call it on every page, before runLoader or startReveal. A link can name itself
 * with data-wa-turn="Work", or opt out with data-wa-turn="off".
 * @param {{ exit?: string }} [options]
 */
export function linkPages({ exit = "tiles" } = {}) {
  const store = { get: () => { try { return sessionStorage.getItem("wa-turn"); } catch { return null; } }, set: value => { try { value === null ? sessionStorage.removeItem("wa-turn") : sessionStorage.setItem("wa-turn", value); } catch { /* private mode */ } } };
  const arrived = store.get();
  store.set(null);
  if (arrived !== null && !prefersLess()) {
    const cover = makeCover(exit, arrived);
    cover.shut();
    afterNavigation();
    document.documentElement.classList.remove("wa-loading");
    const ready = document.readyState === "complete" ? Promise.resolve() : new Promise(resolve => addEventListener("load", resolve, { once: true }));
    const named = new Promise(resolve => setTimeout(resolve, arrived ? 520 : 0));
    Promise.race([Promise.all([ready, named]), new Promise(resolve => setTimeout(resolve, 2500))]).then(() => cover.open());
  }
  let leaving = null;
  document.addEventListener("click", async event => {
    const link = event.target.closest?.("a[href]");
    if (!link || event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (link.target && link.target !== "_self" || link.hasAttribute("download") || link.dataset.waTurn === "off" || prefersLess()) return;
    const to = new URL(link.href, location.href);
    if (to.origin !== location.origin || to.pathname === location.pathname && to.search === location.search) return;
    event.preventDefault();
    if (leaving) return;
    leaving = makeCover(exit, "");
    await leaving.close();
    store.set(link.dataset.waTurn ?? "");
    location.href = to.href;
  });
  // Back brings the page as it was left, cover and all.
  addEventListener("pageshow", event => {
    if (!event.persisted) return;
    leaving?.remove();
    leaving = null;
    store.set(null);
  });
}
