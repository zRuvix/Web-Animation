import { span } from "./curves.js";
import { spiral } from "./spiral.js";
import { follow, picturesOf, runStage, silk, silkArea } from "./stage.js";

/*
 * Pictures that load onto a neat pile and then open into a shape around the headline.
 *
 * A shape says how large a picture is and where it stands. That is all there is to a new one:
 *   words  where the headline goes: middle, top or bottom
 *   size   (width, height) => px, how wide one picture is in a hero of this size
 *   along  ({ count, wide, width, height }) => px, how long the way is they travel on
 *   place  (u, box, index) => { x, y, z, turn, tilt, lean, size, show, layer }
 *          u is the place on that way: 0 is the front, it runs from -.5 to .5 and then starts over.
 *          x, y, z in px from the middle; turn, tilt and lean in degrees around the upright,
 *          the level and the forward axis; show from 0 to 1; layer is what lies on top, by itself
 *          the nearest. Leave out what isn't needed.
 * `box` is { count, wide, tall, width, height, along }.
 */
const full = Math.PI * 2, degrees = 180 / Math.PI;
/** A phone held upright: nothing fits beside the headline there. */
const narrow = width => width < 700;
/** Half the width and height of the orbit. On a phone its sides are off the screen. */
const orbit = ({ wide, width, height }) => narrow(width) ? [width / 2 + wide * .55, height * .31] : [width * .46, height * .36];
export const shapes = {
  /** A ring that turns, seen from a little above. */
  ring: {
    words: "top",
    size: (width, height) => narrow(width) ? Math.min(width * .62, height * .4) : Math.min(width * .46, height * .48),
    along: ({ count, wide }) => Math.max(count, 7) * wide * 1.14,
    place(u, { along, height, width }) {
      const angle = u * full, radius = along / full;
      return { x: Math.sin(angle) * radius, y: height * (narrow(width) ? .13 : .19) - (1 - Math.cos(angle)) * radius * .1, z: (Math.cos(angle) - 1) * radius, turn: angle * degrees, show: .3 + .7 * span(Math.cos(angle), -.6, .7) };
    },
  },
  /** An ellipse around the headline, nearest at the bottom. */
  orbit: {
    words: "middle",
    size: (width, height) => narrow(width) ? width * .42 : Math.min(width * .25, height * .28),
    along: box => full * Math.sqrt((orbit(box)[0] ** 2 + orbit(box)[1] ** 2) / 2),
    place(u, box) {
      const angle = u * full, near = Math.cos(angle), [across, down] = orbit(box);
      return { x: Math.sin(angle) * across, y: Math.sign(near) * Math.abs(near) ** .8 * down, z: near * 190 - 190, turn: -Math.sin(angle) * 24, lean: Math.sin(angle) * near * -7 };
    },
  },
  /** A band that rolls like a wave across the screen. */
  wave: {
    words: "top",
    size: (width, height) => Math.min(width * (narrow(width) ? .64 : .5), height * .42),
    along: ({ count, wide, width }) => Math.max(count * wide * 1.2, width + wide * 2.4),
    place(u, { along, width, height }) {
      const x = u * along, at = x / Math.max(width, 700) * full * .8;
      return { x, y: height * (narrow(width) ? .14 : .18) + Math.sin(at) * height * .085, z: Math.cos(at) * 55 - 55, turn: Math.sin(at) * -26, lean: Math.cos(at) * 5 };
    },
  },
  /** Flying through them. They come out from behind the headline and pass by. */
  tunnel: {
    words: "middle",
    size: (width, height) => Math.min(width * .4, height * .34),
    along: ({ count }) => Math.max(count * 190, 1500),
    place(u, { width, height, along }, index) {
      // Around the headline, the next one never near the last. On a phone only above and below it.
      const round = index * 2.39996, angle = narrow(width) ? Math.sign(Math.sin(round) || 1) * full / 4 + Math.cos(round) * .75 : round;
      const z = 780 - (.5 - u) * along;
      return { x: Math.cos(angle) * width * .47, y: Math.sin(angle) * height * .42, z, turn: Math.cos(angle) * -34, tilt: Math.sin(angle) * 24, show: span(z, -640, -420) * (1 - span(z, 690, 780)) };
    },
  },
  /** Held like cards in a hand. */
  fan: {
    words: "top",
    size: (width, height) => Math.min(width * (narrow(width) ? .56 : .44), height * .4),
    along: ({ count, wide, height, width }) => Math.max(count * wide * (narrow(width) ? .88 : .74), Math.min(height * 6, width * 2.4)),
    place(u, { along, width, height }) {
      const radius = narrow(width) ? width * 1.7 : height * 1.5, angle = u * along / radius;
      return { x: Math.sin(angle) * radius, y: height * (narrow(width) ? .1 : .16) + (1 - Math.cos(angle)) * radius, z: 0, lean: angle * degrees, layer: u * 1000 };
    },
  },
};

const wrap = u => u - Math.floor(u + .5);
const kinds = ["x", "y", "z", "turn", "tilt", "lean"];

function gallery(host, { shape = "orbit", ratio = 1.4, drift = 1, loadMs = 1300, openMs = 1900, maxWaitMs, onOpen } = {}) {
  const form = typeof shape === "string" ? shapes[shape] ?? shapes.orbit : shape;
  const pictures = picturesOf(host);
  const count = pictures.length, list = pictures[0]?.item.parentElement;
  host.dataset.waWords = form.words ?? "middle";

  return runStage(host, {
    total: count, maxWaitMs, onOpen,
    make(stage) {
      const box = { count, wide: 0, tall: 0, width: 0, height: 0, along: 1 };
      /** One for each picture: how far it has come onto the pile, and how much it is lifted. */
      const states = pictures.map(() => ({ landed: { x: 0, v: 0 }, lift: { x: 0, v: 0 }, order: -1 }));
      const seconds = openMs / 1000, pace = () => 62 * drift / box.along;
      let now = 0, gap = 0, landed = 0, opened = stage.calm ? 1 : 0, offset = 0, speed = 0, kick = 0, goal = null, stiff = 26, raised = null, hold = 0;

      function resize() {
        const { width, height } = stage;
        Object.assign(box, { width, height, wide: Math.round(form.size?.(width, height) ?? Math.min(width * .4, height * .4)) });
        box.tall = Math.round(box.wide / ratio);
        box.along = form.along?.(box) ?? count * box.wide * 1.15;
        list.style.setProperty("--wa-wide", `${box.wide}px`);
        list.style.setProperty("--wa-tall", `${box.tall}px`);
      }
      resize();
      list.dataset.waSet = "";

      function put(index) {
        const { item } = pictures[index], { landed: here, lift, order } = states[index];
        const u = wrap(index / count + offset), end = form.place(u, box, index);
        const share = .42, go = silk(span(opened, (1 - share) * (1 - Math.max(0, order) / Math.max(1, count - 1)) * .9, (1 - share) * (1 - Math.max(0, order) / Math.max(1, count - 1)) * .9 + share + (1 - share) * .1));
        let at = { size: 1, show: 1, ...end };
        if (go < 1) {
          // On the pile: nearly straight, the last on top. It comes from below, turning.
          const away = 1 - here.x, pile = { x: away * box.width * .16, y: away * (box.height / 2 + box.tall), z: order * 2, turn: away * -30, tilt: away * 46, lean: (index * 37 % 11 - 5) * 1.3 + away * 16 };
          for (const kind of kinds) at[kind] = pile[kind] + ((end[kind] ?? 0) - pile[kind]) * go;
          // Off the pile first, then to its place. Straight behind it, it would jump through the others.
          const side = Math.sign(end.x || .5 - index % 2), free = 1 - Math.min(1, Math.abs(end.x ?? 0) / box.wide);
          at.x += side * free * Math.sin(Math.PI * go) * box.wide * .95;
          at.z += Math.sin(Math.PI * go) * 120;
          // Seen through only once it is free of the others.
          at.show = (order < 0 ? 0 : 1) + (at.show - 1) * span(go, .6, 1);
          at.size = 1 + (at.size - 1) * go;
        }
        const up = lift.x, layer = Math.round((go < .7 && order >= 0 ? 5000 + order : at.layer ?? at.z ?? 0) + (up > .05 ? 9000 : 0));
        if (states[index].layer !== layer) item.style.zIndex = states[index].layer = layer;
        item.style.transform = `translate3d(${(at.x ?? 0).toFixed(2)}px, ${((at.y ?? 0) - up * 10).toFixed(2)}px, ${((at.z ?? 0) + up * 70).toFixed(2)}px) rotateZ(${((at.lean ?? 0) * (1 - up * .8)).toFixed(3)}deg) rotateY(${((at.turn ?? 0) * (1 - up * .6)).toFixed(3)}deg) rotateX(${((at.tilt ?? 0) * (1 - up * .6)).toFixed(3)}deg) scale(${at.size.toFixed(4)})`;
        item.style.opacity = at.show.toFixed(3);
        item.style.pointerEvents = opened === 1 && at.show > .5 ? "" : "none";
      }

      function slide(dt) {
        if (goal !== null) {
          const state = { x: offset, v: speed };
          offset = follow(state, goal, stiff, dt);
          speed = state.v;
          return;
        }
        // Under the pointer it nearly stops, so a picture can be looked at.
        hold += ((raised === null ? 0 : 1) - hold) * (1 - Math.exp(-dt * 4));
        const push = kick * (1 - Math.exp(-dt * 14)), rest = stage.calm ? 0 : pace() * (1 - hold * .9), settle = stage.calm ? .05 : .75, fade = Math.exp(-dt / settle);
        kick -= push;
        speed += push;
        offset += rest * dt + (speed - rest) * (1 - fade) * settle;
        speed = rest + (speed - rest) * fade;
      }

      return {
        resize,
        async load(index) {
          const { image } = pictures[index];
          image.loading = "eager";
          await image.decode();
        },
        add(_, index) { states[index].waiting = true; },
        frame(ms) {
          const dt = ms / 1000;
          now += ms;
          // One after the other, as quickly as they load but never all at once.
          const next = states.find(state => state.waiting);
          if (next && now >= gap) {
            next.waiting = false;
            next.order = landed++;
            if (stage.calm) next.landed.x = 1;
            gap = now + loadMs / Math.max(1, count);
          }
          for (const { landed, order, lift } of states) {
            if (order >= 0 && landed.x < 1) follow(landed, 1, 9, dt);
            if (landed.x > .9995) landed.x = 1;
          }
          states.forEach(({ lift }, index) => { if (lift.x > .001 || index === raised) follow(lift, index === raised ? 1 : 0, 13, dt); else lift.x = 0; });
          if (opened < 1) {
            if (stage.whole && !states.some(({ waiting, landed, order }) => waiting || order >= 0 && landed.x < .97)) {
              opened = Math.min(1, opened + ms / openMs);
              offset = pace() * seconds * silkArea(opened);
              speed = pace();
            }
          } else slide(dt);
          for (let index = 0; index < count; index++) put(index);
          // Words wait until the pictures are out of their way. At the top they are sooner.
          if (opened > (host.dataset.waWords === "top" ? .5 : .86) || stage.whole && !landed) stage.show();
        },
        get open() { return opened === 1; },
        roll(px) { if (goal === null) kick += Math.max(-1, Math.min(1, px / 400)) * box.wide * 3 / box.along; },
        grab() { goal = offset; stiff = 26; kick = 0; },
        drag(px) { if (goal !== null) goal += px / box.along; },
        release() { goal = null; },
        point(x, y, event) { const found = pictures.findIndex(({ item }) => item.contains(event.target)); raised = found < 0 ? null : found; },
        leave() { raised = null; },
        // The keyboard brings it to the front.
        focus(index) {
          raised = index;
          goal = index === null ? null : offset - wrap(index / count + offset);
          stiff = 5;
        },
        drop() {
          pictures.forEach(({ item }) => item.removeAttribute("style"));
          delete list.dataset.waSet;
        },
      };
    },
  });
}

/**
 * A hero with moving pictures and a loader of its own. Markup:
 *   <section class="wa-hero">
 *     <div class="wa-hero-words"><h1>…</h1><p>…</p></div>
 *     <ul class="wa-pictures"><li><a href="…"><img src="…" alt="…"></a></li> …</ul>
 *   </section>
 * shape: spiral | ring | orbit | wave | tunnel | fan, or one of your own (see the top of this file).
 * @param {HTMLElement} host
 * @param {{ shape?: string | object, ratio?: number, drift?: number, loadMs?: number, openMs?: number, maxWaitMs?: number, onOpen?: () => void }} [options]
 * @returns {() => void} stops it and cleans up
 */
export function hero(host, { shape = "spiral", ...options } = {}) {
  let stop = () => {};
  const other = () => { stop(); stop = gallery(host, { ...options, shape: "orbit" }); };
  host.dataset.waShape = typeof shape === "string" ? shape : "own";
  if (!picturesOf(host).length) { console.error("web-animation: a hero needs pictures inside an element with the class wa-pictures."); host.dataset.waPhase = "open"; return stop; }
  if (shape !== "spiral") stop = gallery(host, { ...options, shape });
  else {
    try { stop = spiral(host, { ...options, onLost() { host.dataset.waShape = "orbit"; other(); } }); } catch { host.dataset.waShape = "orbit"; other(); }
  }
  return () => stop();
}
