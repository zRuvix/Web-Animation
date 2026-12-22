import { glide, mix, span, whenGlide } from "./curves.js";

/*
 * How the loader's screen opens. Each takes the screen size and style and gives:
 *   ms            how long it takes
 *   delayAt(x, y) when the page shows at that point, so entrances can follow it
 *   draw(ctx, t)  the cover that is still there t ms in
 * To add one, write the same three things.
 */
function solid(ctx, points, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  for (const [x, y] of points) ctx.lineTo(x, y);
  ctx.fill();
}

/** Sizes a full-screen canvas for the display and returns its context and size. */
export function fitScreen(canvas) {
  const width = document.documentElement.clientWidth, height = innerHeight;
  const ratio = Math.min(2, devicePixelRatio || 1);
  canvas.width = Math.ceil(width * ratio);
  canvas.height = Math.ceil(height * ratio);
  const ctx = canvas.getContext("2d");
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  return { ctx, width, height };
}

/** The first moment, up to `ms`, when `gone(t)` is true. It has to stay true from then on. */
function firstTime(ms, gone) {
  let early = 0, late = ms;
  for (let i = 0; i < 14; i++) {
    const t = (early + late) / 2;
    if (gone(t)) late = t; else early = t;
  }
  return late;
}

/** A fixed scatter: the same cell always gets the same number, 0 to 1. */
const scatter = (x, y) => {
  const value = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return value - Math.floor(value);
};

/** The part of a shape on the far side of a line at distance `at` along direction (dx, dy). */
function cutShape(points, dx, dy, at, keepFar) {
  const kept = [];
  points.forEach((point, i) => {
    const next = points[(i + 1) % points.length];
    const a = (point[0] * dx + point[1] * dy - at) * (keepFar ? 1 : -1);
    const b = (next[0] * dx + next[1] * dy - at) * (keepFar ? 1 : -1);
    if (a >= 0) kept.push(point);
    if (a * b < 0) kept.push([point[0] + (next[0] - point[0]) * a / (a - b), point[1] + (next[1] - point[1]) * a / (a - b)]);
  });
  return kept;
}

export const exits = {
  /** The screen turns over tile by tile, from the top left corner down. */
  tiles(width, height, { bg, soft, ink, steep, speed }) {
    const turnMs = 620 * speed;
    const sweepMs = 760 * speed;
    const across = Math.max(4, Math.round(width / 104));
    const tile = width / across;
    const at = (x, y) => sweepMs * whenGlide((y + x * .55) / (height + width * .55), steep);
    const tiles = Array.from({ length: across * Math.ceil(height / tile) }, (_, i) => {
      const x = (i % across + .5) * tile;
      const y = (Math.floor(i / across) + .5) * tile;
      return { x, y, at: at(x, Math.min(y, height)) };
    });
    return {
      ms: sweepMs + turnMs,
      delayAt: (x, y) => at(x, y) + turnMs * .4,
      draw(ctx, t) {
        for (const { x, y, at } of tiles) {
          const p = (t - at) / turnMs;
          if (p >= 1) continue;
          const half = tile / 2 + .5;
          if (p <= 0) {
            ctx.fillStyle = mix(bg, bg, 0);
            ctx.fillRect(x - half, y - half, half * 2, half * 2);
            continue;
          }
          const angle = Math.PI * glide(p, steep);
          const size = half * (1 - glide(span(p, .42, 1), steep));
          const cos = Math.cos(angle);
          const sin = Math.sin(angle);
          solid(ctx, [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => {
            // Each corner split along the diagonal hinge and across it.
            const along = (u - v) / 2;
            const side = (u + v) / 2 * cos;
            const near = 520 / (520 + (u + v) / 2 * sin * size * Math.SQRT2);
            return [x + (side + along) * size * near, y + (side - along) * size * near];
          }), cos > 0 ? mix(bg, soft, sin * .5) : mix(soft, ink, -cos * .7));
        }
      },
    };
  },

  /** Upright slats turn edge-on one after another, like a blind being opened. */
  blinds(width, height, { bg, soft, steep, speed }) {
    const turnMs = 640 * speed;
    const sweepMs = 460 * speed;
    const count = Math.max(5, Math.min(16, Math.round(width / 110)));
    const slat = width / count;
    const at = i => sweepMs * i / (count - 1);
    return {
      ms: sweepMs + turnMs,
      delayAt: x => at(Math.min(count - 1, Math.max(0, Math.floor(x / slat)))) + turnMs * .5,
      draw(ctx, t) {
        for (let i = 0; i < count; i++) {
          const angle = Math.PI / 2 * glide((t - at(i)) / turnMs, steep);
          if (angle >= Math.PI / 2) continue;
          const half = slat / 2 * Math.cos(angle) + (angle ? 0 : .5);
          const lean = Math.sin(angle) * slat * .22;
          const x = (i + .5) * slat;
          // The near edge grows past the screen and the far edge shrinks: a slat turning in depth.
          solid(ctx, [[x - half, -lean], [x + half, lean], [x + half, height - lean], [x - half, height + lean]], mix(bg, soft, Math.sin(angle) * .7));
        }
      },
    };
  },

  /** A slanted cut across the middle, and the two halves pull apart. */
  split(width, height, { bg, soft, steep, speed }) {
    const ms = 980 * speed;
    const slope = -.22;
    const reach = height / 2 + Math.abs(slope) * width / 2 + 4;
    const cut = x => height / 2 + (x - width / 2) * slope;
    return {
      ms,
      delayAt: (x, y) => ms * whenGlide(Math.abs(y - cut(x)) / reach, steep),
      draw(ctx, t) {
        const gone = reach * glide(t / ms, steep);
        // The halves slide a little along the cut as they part.
        const slide = gone * .12;
        for (const side of [-1, 1]) {
          const edge = x => cut(x - side * slide) + side * gone - (gone ? 0 : side * .5);
          const far = side < 0 ? -height : height * 2;
          solid(ctx, [[0, edge(0)], [width, edge(width)], [width, far], [0, far]], mix(bg, bg, 0));
          if (gone > 0) solid(ctx, [[0, edge(0)], [width, edge(width)], [width, edge(width) + side * 3], [0, edge(0) + side * 3]], mix(soft, soft, 0));
        }
      },
    };
  },

  /** A camera iris: six blades turn as they open from the middle. */
  iris(width, height, { bg, line, soft, steep, speed }) {
    const ms = 1050 * speed;
    const reach = Math.hypot(width, height) / 2 / Math.cos(Math.PI / 6) + 2;
    const sides = 6;
    return {
      ms,
      delayAt: (x, y) => ms * whenGlide(Math.hypot(x - width / 2, y - height / 2) / reach, steep),
      draw(ctx, t) {
        const p = glide(t / ms, steep);
        const radius = reach * p;
        const twist = p * 1.5 - .4;
        const corner = (i, r) => [width / 2 + Math.cos(twist + i * Math.PI / 3) * r, height / 2 + Math.sin(twist + i * Math.PI / 3) * r];
        ctx.fillStyle = mix(bg, bg, 0);
        ctx.beginPath();
        ctx.rect(0, 0, width, height);
        for (let i = 0; i < sides; i++) ctx[i ? "lineTo" : "moveTo"](...corner(i, radius));
        ctx.closePath();
        ctx.fill("evenodd");
        // The seams between the blades.
        ctx.strokeStyle = mix(line, soft, .4);
        ctx.lineWidth = 1;
        ctx.globalAlpha = Math.min(1, t / 160);
        ctx.beginPath();
        for (let i = 0; i < sides; i++) {
          const [x, y] = corner(i, radius);
          const [px, py] = corner(i - 1, radius);
          const length = Math.hypot(x - px, y - py) || 1;
          const angle = length > 1 ? Math.atan2(y - py, x - px) : twist + i * Math.PI / 3 + Math.PI / 6;
          ctx.moveTo(x, y);
          ctx.lineTo(x + Math.cos(angle) * reach * 2, y + Math.sin(angle) * reach * 2);
        }
        ctx.stroke();
        ctx.globalAlpha = 1;
      },
    };
  },

  /** Columns let go and fall, the middle ones first. */
  fall(width, height, { bg, soft, speed }) {
    const count = Math.max(5, Math.min(14, Math.round(width / 120)));
    const column = width / count;
    const fallMs = 620 * speed;
    const spreadMs = 420 * speed;
    const middle = (count - 1) / 2;
    // A fixed shuffle keeps neighbours from dropping as one block.
    const at = i => spreadMs * (Math.abs(i - middle) / Math.max(1, middle) * .7 + (i * 7 % 5) / 5 * .3);
    return {
      ms: spreadMs + fallMs,
      delayAt: (x, y) => at(Math.min(count - 1, Math.max(0, Math.floor(x / column)))) + fallMs * (.18 + .82 * Math.sqrt(span(y, 0, height))),
      draw(ctx, t) {
        for (let i = 0; i < count; i++) {
          const p = span(t, at(i), at(i) + fallMs);
          if (p >= 1) continue;
          // A small lift before it lets go, then gravity.
          const top = p < .18 ? -Math.sin(p / .18 * Math.PI) * 14 : height * ((p - .18) / .82) ** 2;
          ctx.fillStyle = mix(bg, soft, span(p, .1, .6) * .35);
          ctx.fillRect(i * column - .5, p ? top : -1, column + 1, height + 40);
        }
      },
    };
  },

  /** Two doors swing away from the viewer on their outer edges. */
  doors(width, height, { bg, soft, ink, steep, speed }) {
    const ms = 1050 * speed;
    const leaf = width / 2;
    const place = t => {
      const angle = Math.PI / 2 * glide(t / ms, steep);
      const near = 1500 / (1500 + Math.sin(angle) * leaf);
      return { angle, edge: leaf * Math.cos(angle) * near, half: height / 2 * near };
    };
    return {
      ms,
      delayAt: x => firstTime(ms, t => place(t).edge <= Math.min(x, width - x)),
      draw(ctx, t) {
        const { angle, edge, half } = place(t);
        const fill = mix(bg, soft, Math.sin(angle) * .75);
        const middle = height / 2, over = angle ? 0 : .5;
        solid(ctx, [[0, 0], [edge + over, middle - half], [edge + over, middle + half], [0, height]], fill);
        solid(ctx, [[width, 0], [width - edge - over, middle - half], [width - edge - over, middle + half], [width, height]], fill);
        // The thickness of the doors catches the light.
        if (angle > .02) for (const x of [edge, width - edge]) {
          ctx.fillStyle = mix(soft, ink, .3);
          ctx.fillRect(x - 1.5, middle - half, 3, half * 2);
        }
      },
    };
  },

  /** A sheet of paper turned from its bottom right corner. */
  peel(width, height, { bg, soft, line, steep, speed }) {
    const ms = 1150 * speed;
    const angle = Math.atan2(height, width * .75);
    const dx = Math.cos(angle), dy = Math.sin(angle);
    const far = width * dx + height * dy;
    const sheet = [[0, 0], [width, 0], [width, height], [0, height]];
    return {
      ms,
      delayAt: (x, y) => ms * whenGlide(1 - (x * dx + y * dy) / far, steep),
      draw(ctx, t) {
        const fold = far * (1 - glide(t / ms, steep));
        solid(ctx, cutShape(sheet, dx, dy, fold, false), mix(bg, bg, 0));
        if (t <= 0) return;
        // The turned part, mirrored over the fold: the paper's lighter back.
        const flap = cutShape(sheet, dx, dy, fold, true).map(([x, y]) => {
          const past = 2 * (x * dx + y * dy - fold);
          return [x - past * dx, y - past * dy];
        });
        const shade = ctx.createLinearGradient(fold * dx, fold * dy, (fold - 260) * dx, (fold - 260) * dy);
        shade.addColorStop(0, mix(soft, bg, .25));
        shade.addColorStop(.35, mix(line, bg, .1));
        shade.addColorStop(1, mix(line, soft, .2));
        solid(ctx, flap, shade);
      },
    };
  },

  /** Blocks blink out in a scattered order, thinning from the middle. */
  dissolve(width, height, { bg, soft, speed, corner }) {
    const across = Math.max(8, Math.round(width / 58));
    const size = width / across;
    const down = Math.ceil(height / size);
    const popMs = 300 * speed, spreadMs = 820 * speed;
    const reach = Math.hypot(width, height) / 2;
    const at = (column, row) => spreadMs * (scatter(column, row) * .55 + Math.hypot((column + .5) * size - width / 2, (row + .5) * size - height / 2) / reach * .45);
    return {
      ms: spreadMs + popMs,
      delayAt: (x, y) => at(Math.floor(x / size), Math.floor(y / size)) + popMs * .5,
      draw(ctx, t) {
        for (let row = 0; row < down; row++) for (let column = 0; column < across; column++) {
          const p = span(t, at(column, row), at(column, row) + popMs);
          if (p >= 1) continue;
          const side = p ? size * (1 - p * p) : size + 1;
          ctx.fillStyle = mix(bg, soft, p * .8);
          ctx.beginPath();
          ctx.roundRect((column + .5) * size - side / 2, (row + .5) * size - side / 2, side, side, p ? side * corner * p : 0);
          ctx.fill();
        }
      },
    };
  },

  /** Columns leave in turn, one up and the next down. */
  steps(width, height, { bg, soft, steep, speed }) {
    const count = Math.max(4, Math.min(12, Math.round(width / 150)));
    const column = width / count;
    const goMs = 720 * speed, spreadMs = 400 * speed;
    const at = i => spreadMs * i / (count - 1);
    return {
      ms: goMs + spreadMs,
      delayAt(x, y) {
        const i = Math.min(count - 1, Math.max(0, Math.floor(x / column)));
        return at(i) + goMs * whenGlide(i % 2 ? span(y, 0, height) : 1 - span(y, 0, height), steep);
      },
      draw(ctx, t) {
        for (let i = 0; i < count; i++) {
          const p = glide((t - at(i)) / goMs, steep);
          if (p >= 1) continue;
          ctx.fillStyle = mix(bg, soft, Math.sin(Math.PI * p) * .45);
          ctx.fillRect(i * column - .5, (i % 2 ? 1 : -1) * height * p - (p ? 0 : 1), column + 1, height + 2);
        }
      },
    };
  },

  /** The cover is pulled up like cloth: its lower edge bends while it moves. */
  lift(width, height, { bg, soft, steep, speed }) {
    const ms = 1000 * speed;
    const bend = Math.min(190, height * .24);
    return {
      ms,
      delayAt: (x, y) => ms * whenGlide(1 - span(y, 0, height) * .92, steep),
      draw(ctx, t) {
        const p = glide(t / ms, steep);
        const edge = (height + bend) * (1 - p) + (p ? 0 : 1);
        const pull = Math.sin(Math.PI * p) * bend;
        // A second fold trails just behind the first.
        for (const [drop, fill] of [[pull * .35, mix(bg, soft, .45)], [0, mix(bg, bg, 0)]]) {
          ctx.fillStyle = fill;
          ctx.beginPath();
          ctx.moveTo(0, -1);
          ctx.lineTo(width, -1);
          ctx.lineTo(width, edge + drop);
          ctx.quadraticCurveTo(width / 2, edge + drop - pull * 2, 0, edge + drop);
          ctx.fill();
        }
      },
    };
  },
};
