import { clamp, prefersLess } from "./curves.js";
import { letters } from "./text.js";

/*
 * Everything around a moving piece that isn't the piece: the clock, honest loading, sizes,
 * colours that follow the theme, the pointer, scrolling, visitors who want less motion, and
 * cleaning up. spiral.js and gallery.js are built on it; so should anything new be.
 */

/** From rest to rest with no edge anywhere. For big moves, where `glide` is too sharp. */
export const silk = value => { const t = clamp(value); return t * t * t * (t * (t * 6 - 15) + 10); };
/** The area under `silk`: how far something has come that starts moving this softly. */
export const silkArea = t => t ** 4 * (t * (t - 3) + 2.5);

/** Takes `state` ({ x, v }) to `goal` like a spring that never swings past it. The same at every frame rate. */
export function follow(state, goal, stiff, seconds) {
  const go = state.v + stiff * (state.x - goal), fade = Math.exp(-stiff * seconds);
  state.x = goal + (state.x - goal + go * seconds) * fade;
  state.v = (state.v - stiff * go * seconds) * fade;
  return state.x;
}

/** Loads one picture for a canvas, no larger than it will ever be shown, away from the page's own work. */
export async function openPicture(src, most) {
  const picture = new Image();
  if (new URL(src, location.href).origin !== location.origin) picture.crossOrigin = "anonymous";
  picture.src = src;
  await picture.decode();
  const share = Math.min(1, most / picture.naturalWidth);
  try {
    return await createImageBitmap(picture, { resizeWidth: Math.max(1, Math.round(picture.naturalWidth * share)), resizeHeight: Math.max(1, Math.round(picture.naturalHeight * share)), resizeQuality: "high" });
  } catch { return picture; }
}

/** Any CSS colour as red, green and blue from 0 to 1. */
function parts(css) {
  const probe = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  probe.fillStyle = css;
  probe.fillRect(0, 0, 1, 1);
  return [...probe.getImageData(0, 0, 1, 1).data].slice(0, 3).map(value => value / 255);
}

/** The items of the hero's `.wa-pictures` list, each with its picture and its link. */
export const picturesOf = host => [...host.querySelectorAll(".wa-pictures > *")]
  .map(item => ({ item, image: item.matches("img") ? item : item.querySelector("img"), link: item.matches("a") ? item : item.querySelector("a[href]") }))
  .filter(({ image }) => image);

/**
 * Runs a piece inside `host` until the function it returns is called.
 *
 *   const stop = runStage(host, {
 *     total: 12,                        how many things load
 *     make: stage => ({                 build it; stage.width and stage.height are known
 *       load: index => promise,         start loading one; what it resolves with goes to `add`
 *       add(thing, index) {},           it has come. At most one in a frame, so handing it over never drops one
 *       frame(ms) {},                   draw. ms since the last frame, never more than 34
 *       resize() {}, paint(paper, ink) {}, leave() {}, drop() {},
 *       get open() {},                  true once people may touch it. Until then the rest stays quiet:
 *       roll(px) {},                    the wheel, or the page scrolled
 *       grab() {}, drag(px) {}, release() {},
 *       point(x, y, event) {},          the pointer, in px from the middle; leave() when it goes
 *       press(x, y, event) {},          a click that wasn't a drag
 *       focus(index or null) {},        the keyboard reached a link
 *     }),
 *   });
 *
 * stage: { host, width, height, calm, here, missing, total, whole, show() }
 *   calm   the visitor asked for less motion: show the finished picture, and let nothing move by itself
 *   whole  everything that will come has come
 *   show() the words may appear; call it when the piece has opened far enough
 */
export function runStage(host, { total = 0, maxWaitMs = 10000, onOpen, make }) {
  const calm = prefersLess(), started = performance.now();
  const measure = () => { stage.width = host.clientWidth || 1; stage.height = host.clientHeight || 1; };
  const stage = {
    host, calm, total, width: 1, height: 1, here: 0, missing: 0, whole: !total,
    show() {
      if (host.dataset.waPhase === "open") return;
      host.dataset.waPhase = "open";
      host.removeAttribute("aria-busy");
      onOpen?.();
    },
  };
  measure();
  const piece = make(stage);

  // Words come in one by one, once the piece has opened.
  host.dataset.waPhase = "loading";
  host.setAttribute("aria-busy", "true");
  const heading = host.querySelector(".wa-hero-words :is(h1, h2)");
  if (heading && heading.dataset.waSplit === undefined && !calm) {
    heading.dataset.waSplit = "";
    let count = 0;
    const walker = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT), nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    for (const node of nodes) if (node.data.trim()) {
      const line = letters(node.data, "words", count);
      count = line.count;
      node.replaceWith(line.fragment);
    }
    host.style.setProperty("--wa-count", count);
  }

  const waiting = [];
  let stopped = false, visible = true, frame = 0, before = 0;
  Array.from({ length: total }, (_, index) => Promise.resolve().then(() => piece.load?.(index)).then(
    thing => { if (!stopped) waiting.push([thing, index]); },
    () => { stage.missing++; },
  ));

  function draw(now) {
    frame = requestAnimationFrame(draw);
    const passed = Math.min(34, Math.max(0, now - before));
    before = now;
    const late = performance.now() - started > maxWaitMs;
    if (waiting.length && !stage.whole) {
      piece.add?.(...waiting.shift());
      stage.here++;
    }
    stage.whole ||= late || stage.here + stage.missing >= total;
    piece.frame(passed);
  }
  // Off the screen it rests, and goes on where it was.
  const wake = () => {
    cancelAnimationFrame(frame);
    if (stopped || !visible) return;
    before = performance.now();
    frame = requestAnimationFrame(draw);
  };

  // Its colours have a very short transition, so this hears about every change of theme.
  const probe = host.appendChild(document.createElement("i"));
  probe.className = "wa-probe";
  const paint = () => { const css = getComputedStyle(probe); piece.paint?.(parts(css.backgroundColor), parts(css.color)); };
  paint();
  probe.addEventListener("transitionend", paint);
  const sizes = new ResizeObserver(() => { measure(); piece.resize?.(); });
  sizes.observe(host);
  const watcher = new IntersectionObserver(entries => { visible = entries.at(-1).isIntersecting; wake(); });
  watcher.observe(host);

  let held = null, dragged = false, rolled = -1e9, scrolled = scrollY;
  const place = event => { const box = host.getBoundingClientRect(); return [event.clientX - box.left - box.width / 2, event.clientY - box.top - box.height / 2]; };
  function letGo() {
    if (held?.moved) piece.release?.();
    delete host.dataset.waHeld;
    held = null;
  }
  const listen = {
    pointermove(event) {
      // Let go somewhere outside, where nobody heard it.
      if (held && !event.buttons) letGo();
      if (held && held.id === event.pointerId) {
        const by = event.clientX - held.x;
        if (!held.moved && Math.abs(by) > 5) {
          held.moved = dragged = true;
          held.x = event.clientX;
          piece.leave?.();
          piece.grab?.();
          host.setPointerCapture(event.pointerId);
          host.dataset.waHeld = "";
        } else if (held.moved) {
          piece.drag?.(by);
          held.x = event.clientX;
        }
      } else if (event.pointerType !== "touch" && piece.open) piece.point?.(...place(event), event);
    },
    pointerdown(event) {
      dragged = false;
      if (!event.button && piece.open && !event.target.closest(".wa-hero-words *")) held = { x: event.clientX, id: event.pointerId, moved: false };
    },
    pointerup: letGo, pointercancel: letGo,
    pointerleave() { if (!held?.moved) piece.leave?.(); },
    dragstart(event) { event.preventDefault(); },
    click(event) {
      // The click at the end of a drag isn't one.
      if (dragged) { event.preventDefault(); event.stopPropagation(); } else if (piece.open) piece.press?.(...place(event), event);
      dragged = false;
    },
    focusin(event) {
      const index = picturesOf(host).findIndex(({ item }) => item.contains(event.target));
      if (index >= 0 && event.target.matches(":focus-visible") && piece.open) piece.focus?.(index);
    },
    focusout() { piece.focus?.(null); },
  };
  for (const [type, listener] of Object.entries(listen)) host.addEventListener(type, listener, type === "click");
  // A wheel is heard by itself; a finger, the keys and the scrollbar through the page.
  const wheel = event => {
    rolled = event.timeStamp;
    if (visible && !calm && piece.open && !event.ctrlKey) piece.roll?.(event.deltaMode ? event.deltaY * 32 : event.deltaY);
  };
  const scroll = event => {
    const by = scrollY - scrolled;
    scrolled = scrollY;
    if (visible && !calm && piece.open && event.timeStamp - rolled > 400) piece.roll?.(by);
  };
  addEventListener("wheel", wheel, { passive: true });
  addEventListener("scroll", scroll, { passive: true });

  return function stop() {
    if (stopped) return;
    stopped = true;
    cancelAnimationFrame(frame);
    sizes.disconnect();
    watcher.disconnect();
    for (const [type, listener] of Object.entries(listen)) host.removeEventListener(type, listener, type === "click");
    removeEventListener("wheel", wheel);
    removeEventListener("scroll", scroll);
    probe.remove();
    piece.drop?.();
  };
}
