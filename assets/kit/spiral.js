import { clamp, span } from "./curves.js";
import { openPicture, picturesOf, runStage, silk, silkArea } from "./stage.js";

/*
 * Pictures on a spiral around the headline. All of them lie on one long strip, and only the
 * shape of that strip changes:
 *  - winding: it comes in flat from the right and winds onto a coil, as far as it has loaded,
 *  - opening: the coil lets go from the outside in and stretches into a tall spiral,
 *  - open: the spiral stands still in the room and the pictures slide along it.
 * One unit is the height of a picture. x goes right, y up and z towards you.
 */

const mix = (a, b, t) => a + (b - a) * t;
const turn = Math.PI * 2;

/** Space between two pictures, and the radius of their corners. */
const gap = .13;
const corner = .075;
/** The coil: how wide its hole is, in pictures, and the space between two layers. */
const hole = .6, layer = .36;
/** How far one picture at the front is larger than in the middle of the spiral. */
const near = 1.45;
/** Units the pictures travel in a second when nobody touches them. */
const pace = .42;
/** Where the flat strip meets the coil it starts to bend this early, in radians, so nothing jerks. */
const early = .55;
/** How far past its end the strip aims, in pictures. Less makes it arrive more slowly. */
const runs = 2.2;
/** How much later the inside of the coil lets go than the outside, as a share of the opening. */
const loosens = .16;

/** Which of `count` pictures lies at a place of the strip, when every round starts `shift` further on. */
const pick = (place, count, shift) => (((place + Math.floor(place / count) * shift) % count) + count) % count;

/** The shift that keeps a picture furthest from its own copies: beside it, and right above or below it, a turn away. */
function spread(count, turned) {
  let best = 0, most = -1;
  for (let shift = 0; shift <= count / 2; shift++) {
    let least = Infinity;
    for (let j = 0; j < count; j++) for (let far = 1; far < turned * 1.5; far++) {
      if (pick(j, count, shift) === pick(j + far, count, shift)) least = Math.min(least, far, Math.abs(far - turned));
    }
    if (least > most) [best, most] = [shift, least];
  }
  return best;
}

/** Where the columns of one picture are, from -1 to 1, and how high they reach. Its corners are round because of this. */
function outline(ratio) {
  const across = [], up = [], bend = 6, flat = 14;
  for (let i = 0; i <= bend; i++) {
    const angle = i / bend * Math.PI / 2;
    across.push(-ratio / 2 + corner * (1 - Math.cos(angle)));
    up.push(.5 - corner * (1 - Math.sin(angle)));
  }
  for (let i = 1; i < flat; i++) {
    across.push(mix(-ratio / 2 + corner, ratio / 2 - corner, i / flat));
    up.push(.5);
  }
  for (let i = bend; i >= 0; i--) {
    across.push(-across[i]);
    up.push(up[i]);
  }
  return { across, up };
}

/** How the spiral stands in a box of this size, in units, and px for one unit. */
function fit(width, height, ratio) {
  const wide = clamp((width / height - .6) / .8);
  const tall = Math.min(height * mix(.2, .27, wide), width * .56 / ratio);
  const unit = tall / near, radius = width * mix(.46, .39, wide) / unit;
  // Two strands pass in front, above and below the middle. The headline stands between them.
  const rise = 2 * height * mix(.3, .37, wide) / tall;
  const lean = Math.atan(rise / (turn * radius));
  return { unit, radius, lean, tall, sink: Math.sin(lean), around: radius / Math.cos(lean), depth: radius * near / (near - 1) };
}

class SpiralMotion {
  /** For every corner point of every picture: place, then the direction it faces. */
  points = new Float32Array(0);
  /** Which picture of the strip is where in `points`. */
  indices = [];
  view = { unit: 1, depth: 10, tilt: 0, swing: 0 };
  phase = "winding";
  /** How far the coil has opened, 0 to 1. */
  opened = 0;

  shape;
  step;
  /** How many pictures the coil holds, and its length. */
  coil;
  length;
  inner;
  outer;

  width = 1;
  height = 1;
  spiral = fit(1, 1, 1);
  now = 0;
  /** How much of the strip has been wound up, and how fast it goes. */
  wound = { x: 0, v: 0 };
  started = false;
  sway = 0;
  ready = 0;
  from = { turned: 0, speed: 0 };
  to = { turned: 0, speed: 0 };
  /** The point of the strip that is in the middle of the screen. */
  middle = 0;
  aside = 0;
  speed = 0;
  kick = 0;
  goal = null;
  stiff = 24;
  hold = 0;
  lifts = new Map();
  raised = null;
  lean = { x: 0, y: 0, vx: 0, vy: 0, toX: 0, toY: 0 };

  constructor(ratio, pictures, loadMs, openMs, drift) {
    Object.assign(this, { ratio, loadMs, openMs, drift });
    this.shape = outline(ratio);
    this.step = ratio + gap;
    // Few pictures go around twice, and very many wait outside.
    this.coil = pictures < 9 ? pictures * Math.ceil(9 / Math.max(1, pictures)) : Math.min(16, pictures);
    this.length = this.coil * this.step;
    this.inner = hole * this.step;
    this.outer = this.coilAt(this.length);
  }

  resize(width, height) {
    this.width = width;
    this.height = height;
    this.spiral = fit(width, height, this.ratio);
    if (!this.started) {
      this.started = true;
      this.wound.x = -width / 2 / this.small - .2;
    }
    if (this.phase === "opening") this.aim();
  }

  /** Width in px of the largest picture. */
  get largest() { return this.spiral.tall * this.ratio; }
  /** How far the pictures are from the axis they turn around. */
  get reach() { return mix(this.outer, this.spiral.radius, silk(this.opened)); }
  get small() { return Math.min(this.height * .6, this.width * .7) / (2 * this.outer); }
  /** Pictures needed to fill the spiral past the edges of the screen. */
  get many() {
    const { unit, sink, depth, radius } = this.spiral;
    return Math.ceil((this.height / 2 / (unit * depth / (depth + radius)) + 1.1) * 2 / sink / this.step) + 1;
  }

  /** Radius of the coil at a point of the strip. Every turn lies `layer` further out. */
  coilAt(a) { return Math.sqrt(this.inner ** 2 + layer / Math.PI * Math.max(0, a)); }
  coilTurn(a) { return a < 0 ? a / this.inner : (this.coilAt(a) - this.inner) * turn / layer; }

  /** Straight to the open spiral, for visitors who asked for less motion. */
  skip() {
    this.phase = "open";
    this.opened = 1;
    this.middle = this.length / 2;
  }

  /** The coil turns on as far as its speed carries it. The strip moves a little up or down, to be in the middle where the turning ends. */
  aim() {
    const { from, to, spiral, openMs, drift } = this, seconds = openMs / 1000;
    to.speed = pace * drift / spiral.around;
    to.turned = from.turned + Math.max(from.speed * seconds * .42, turn * .6);
    const off = (to.turned + Math.PI) - (this.length / 2 + pace * drift * seconds / 2) / spiral.around;
    this.aside = (off - Math.round(off / turn) * turn) * spiral.around;
  }
  /** Which point of the strip is in the middle while the coil opens. */
  middleAt(t) { return this.length / 2 + this.aside * silk(t) + pace * this.drift * this.openMs / 1000 * silkArea(t); }

  /** Which of `count` pictures belongs at a place of the strip. */
  pick(place, count) {
    if (this.order?.count !== count) this.order = { count, shift: spread(count, turn * this.spiral.around / this.step) };
    return pick(place, count, this.order.shift);
  }
  order = null;

  /** Lets time pass. `ready` is how much of the coil has loaded, 0 to 1. */
  advance(ms, ready, calm) {
    const dt = ms / 1000;
    this.now += dt;
    this.ready = ready;
    if (this.phase === "winding") this.wind(dt);
    else if (this.phase === "opening") {
      const over = this.opened + ms / this.openMs - 1;
      this.opened = Math.min(1, over + 1);
      if (over >= 0) {
        this.phase = "open";
        this.middle = this.middleAt(1);
        this.speed = pace * this.drift;
        // The rest of this moment already belongs to the open spiral.
        this.slide(over * this.openMs / 1000, calm);
      }
    } else this.slide(dt, calm);

    const { lean } = this, pull = 5;
    for (const [x, v, to] of [["x", "vx", "toX"], ["y", "vy", "toY"]]) {
      const go = lean[v] + pull * (lean[x] - lean[to]), fade = Math.exp(-pull * dt);
      const next = lean[to] + (lean[x] - lean[to] + go * dt) * fade;
      lean[v] = (lean[v] - pull * go * dt) * fade;
      lean[x] = next;
    }
    for (const [index, lift] of this.lifts) {
      const to = index === this.raised ? 1 : 0, stiff = 13;
      const go = lift.v + stiff * (lift.x - to), fade = Math.exp(-stiff * dt);
      lift.x = to + (lift.x - to + go * dt) * fade;
      lift.v = (lift.v - stiff * go * dt) * fade;
      if (!to && lift.x < .001) this.lifts.delete(index);
    }
    this.settle();
  }

  wind(dt) {
    const { wound, step, length } = this;
    const all = this.ready >= 1;
    // Never past what has loaded. When all of it has, it runs on into the opening.
    const target = all ? length + step * runs : this.ready * length;
    const most = (length + this.width / 2 / this.small) / (this.loadMs / 1000), time = .3;
    const pull = 2 / time, x = pull * dt, fade = 1 / (1 + x + .48 * x * x + .235 * x * x * x);
    const change = Math.max(-most * time, Math.min(most * time, wound.x - target)), goal = wound.x - change;
    const push = (wound.v + pull * change) * dt;
    wound.v = (wound.v - pull * push) * fade;
    wound.x = goal + (change + push) * fade;
    // Waiting for a slow connection, the coil rocks back and forth.
    const waiting = !all && target - wound.x < step * .4 ? 1 : 0;
    this.sway += (waiting - this.sway) * (1 - Math.exp(-dt * (waiting ? 1.4 : 7)));
    if (!all || wound.x < length - step * 1.1) return;
    this.phase = "opening";
    this.from = { turned: this.coilTurn(this.paid), speed: Math.max(0, wound.v) / this.coilAt(wound.x) };
    this.aim();
  }
  get paid() { return this.wound.x - this.sway * this.step * .16 * (1 - Math.cos(this.now * 2.1)); }

  slide(dt, calm) {
    const { goal } = this;
    if (goal !== null) {
      const go = this.speed + this.stiff * (this.middle - goal), fade = Math.exp(-this.stiff * dt);
      this.middle = goal + (this.middle - goal + go * dt) * fade;
      this.speed = (this.speed - this.stiff * go * dt) * fade;
      return;
    }
    // Under the pointer it nearly stops, so a picture can be looked at.
    this.hold += ((this.raised === null ? 0 : 1) - this.hold) * (1 - Math.exp(-dt * 4));
    const push = this.kick * (1 - Math.exp(-dt * 14));
    this.kick -= push;
    this.speed += push;
    const rest = calm ? 0 : pace * this.drift * (1 - this.hold * .9), fade = Math.exp(-dt / (calm ? .05 : .75));
    this.middle += rest * dt + (this.speed - rest) * (1 - fade) * (calm ? .05 : .75);
    this.speed = rest + (this.speed - rest) * fade;
  }

  /** Takes hold of the strip, and moves it by so many px. */
  grab() { this.goal = this.middle; this.stiff = 26; this.kick = 0; }
  drag(px) { if (this.goal !== null) this.goal -= px / this.spiral.tall; }
  release() { this.goal = null; }
  /** A push from the scroll wheel or the page, in px. */
  push(px) { if (this.phase === "open" && this.goal === null) this.kick += Math.max(-9, Math.min(9, px / this.spiral.tall * .8)); }
  /** Brings a picture to the front, for people who use the keyboard. */
  show(picture, pictures) {
    if (this.phase !== "open") return;
    const { around } = this.spiral, half = Math.PI * around;
    let best = Infinity, index = 0;
    const reach = Math.ceil(half / this.step) + pictures * 2, first = Math.floor(this.middle / this.step) - reach;
    for (let j = first; j <= first + reach * 2; j++) {
      if (this.pick(j, pictures) !== picture) continue;
      for (const side of [-half, half]) {
        const go = (j + .5) * this.step - side - this.middle;
        if (Math.abs(go) < Math.abs(best)) [best, index] = [go, j];
      }
    }
    this.goal = this.middle + best;
    this.stiff = 5;
    this.raise(index);
  }
  raise(index) {
    this.raised = index;
    if (index !== null && !this.lifts.has(index)) this.lifts.set(index, { x: 0, v: 0 });
  }
  get lifted() { return this.raised; }
  /** The pointer, from -1 to 1 on both sides. */
  look(x, y) { this.lean.toX = x; this.lean.toY = y; }

  /** Which picture of the strip lies at this point, counted in px from the middle of the box. */
  at(px, py) {
    if (this.phase !== "open") return null;
    const { unit, depth, tilt, swing } = this.view, { radius, around, sink, lean } = this.spiral;
    const [a, b, c, d] = [Math.cos(tilt), Math.sin(tilt), Math.cos(swing), Math.sin(swing)];
    // Out of the view and back into the room.
    const back = (x, y, z) => {
      const [v, w] = [y * a + z * b, -y * b + z * a];
      return [x * c - w * d, v, x * d + w * c];
    };
    const eye = back(0, 0, depth), way = back(px / unit, py / unit, -depth);
    const p = way[0] ** 2 + way[2] ** 2, q = eye[0] * way[0] + eye[2] * way[2], r = eye[0] ** 2 + eye[2] ** 2 - radius ** 2;
    const inside = q * q - p * r;
    if (inside < 0) return null;
    const t = (-q - Math.sqrt(inside)) / p, [x, y, z] = [0, 1, 2].map(i => eye[i] + way[i] * t);
    const angle = Math.atan2(x, z) - Math.PI;
    const strand = Math.round((-y / sink / around - angle) / turn), along = (angle + strand * turn) * around;
    if (Math.abs(y + along * sink) * Math.cos(lean) > .5) return null;
    const place = (this.middle + along) / this.step, index = Math.floor(place);
    return Math.abs(place - index - .5) * this.step < this.ratio / 2 ? index : null;
  }

  /** Works out where every point is. */
  settle() {
    const { shape, step, spiral, view, phase } = this, columns = shape.across.length;
    const e = silk(this.opened), open = phase === "open";
    view.unit = Math.exp(mix(Math.log(this.small), Math.log(spiral.unit), e));
    view.depth = 1 / mix(1 / (this.outer * 11), 1 / spiral.depth, e);
    view.tilt = mix(.62, 0, e) - this.lean.y * .05 * e;
    view.swing = this.lean.x * .07 * e;

    const middle = open ? this.middle : this.middleAt(this.opened);
    let first = 0, last = this.coil - 1;
    if (phase !== "winding") {
      const start = Math.ceil(middle / step - this.many / 2 - .5);
      first = open ? start : Math.min(0, start);
      last = open ? start + this.many - 1 : Math.max(last, start + this.many - 1);
    }
    const count = last - first + 1;
    if (this.points.length !== count * columns * 12) this.points = new Float32Array(count * columns * 12);
    if (this.indices[0] !== first || this.indices.length !== count) this.indices = Array.from({ length: count }, (_, i) => first + i);

    if (open) {
      for (let j = first; j <= last; j++) this.along(j - first, (j + .5) * step - middle, 0, this.lifts.get(j)?.x ?? 0);
      return;
    }

    // While it winds and opens, the shape differs from point to point, so it is followed from the inside out.
    const t = this.opened, winding = phase === "winding", { length } = this;
    const paid = this.paid, turned = winding ? this.coilTurn(paid) : travel(this.from, this.to, this.openMs / 1000, t);
    const loose = (a) => { const starts = loosens * (1 - clamp(a / length)); return silk(span(t, starts, starts + 1 - loosens)); };
    let before = 0, angle = -turned, inside = this.coilAt(0);
    // The part that isn't on the coil yet: where it has come to, and which way it goes.
    let path = null;
    for (let j = 0; j < this.coil; j++) for (let i = 0; i < columns; i++) {
      const a = (j + .5) * step + shape.across[i], half = (a + before) / 2, m = winding ? 0 : loose(half);
      angle += (a - before) * Math.cos(spiral.lean * m) / mix(this.coilAt(half), spiral.radius, m);
      const now = winding ? 0 : loose(a), radius = mix(this.coilAt(a), spiral.radius, now), out = (radius - inside) / (a - before);
      before = a;
      inside = radius;
      const y = -(a - middle) * spiral.sink * now, lean = spiral.lean * now;
      if (angle > -early) {
        // The radius a little further in, at an angle this side has already passed.
        const at = (back) => radius - out * Math.min(a, (angle - back) * radius);
        path ??= { angle: -early, x: -Math.sin(early) * at(-early), z: Math.cos(early) * at(-early) };
        const steps = Math.ceil((angle - path.angle) / .04), by = (angle - path.angle) / steps;
        for (let k = 0; k < steps; k++) {
          const half = path.angle + by / 2, way = straighten(half), wider = out * (1 - silk((half + early) / (2 * early))), go = by * at(half);
          path.x += (Math.cos(way) + Math.sin(way) * wider) * go;
          path.z += (Math.cos(way) * wider - Math.sin(way)) * go;
          path.angle += by;
        }
        this.column(j - first, i, path.x, y, path.z, straighten(angle), lean, shape.up[i]);
      } else this.column(j - first, i, Math.sin(angle) * radius, y, Math.cos(angle) * radius, angle, lean, shape.up[i]);
    }
    if (winding) return;
    // The strands above and below catch up along the spiral.
    const away = 1 - silk(span(t, .12, 1)), late = away * 1.7 / spiral.sink, outside = angle + (length - before) / spiral.around;
    for (let j = first; j <= last; j++) {
      if (j >= 0 && j < this.coil) continue;
      const a = (j + .5) * step + (j < 0 ? -late : late);
      const real = j < 0 ? a / spiral.around - turned : outside + (a - length) / spiral.around;
      this.along(j - first, a - middle, real - Math.PI - (a - middle) / spiral.around, 0, away * (j < 0 ? 7 : -7));
    }
  }

  /** One picture on the open spiral, `along` units from the middle of the screen and `above` its place. */
  along(slot, along, off, lift, above = 0) {
    const { shape, spiral } = this, { around, radius, sink, lean } = spiral;
    const centre = Math.PI + along / around + off, [s, c] = [Math.sin(centre), Math.cos(centre)];
    for (let i = 0; i < shape.across.length; i++) {
      const wide = shape.across[i], angle = centre + wide / around;
      let [x, y, z] = [Math.sin(angle) * radius, above - (along + wide) * sink, Math.cos(angle) * radius];
      if (lift > 0) {
        // It comes towards you, larger and flatter.
        const flat = wide * Math.cos(lean), amount = lift * .6, size = 1 + lift * .07;
        x = mix(x, s * radius + c * flat, amount) * size + s * lift * .1;
        z = mix(z, c * radius - s * flat, amount) * size + c * lift * .1;
        y = -along * sink - wide * sink * size;
        this.column(slot, i, x, y, z, centre + wide / around * (1 - amount), lean, shape.up[i] * size);
      } else this.column(slot, i, x, y, z, angle, lean, shape.up[i]);
    }
  }

  /** The upper and lower point of one column. `angle` is where it faces, `lean` how steep the strip is there. */
  column(slot, i, x, y, z, angle, lean, up) {
    const { points } = this, [s, c] = [Math.sin(angle), Math.cos(angle)], over = Math.sin(lean) * up, high = Math.cos(lean) * up;
    let at = (slot * this.shape.across.length + i) * 12;
    for (const side of [1, -1]) {
      points[at++] = x + c * over * side;
      points[at++] = y + high * side;
      points[at++] = z - s * over * side;
      points[at++] = s;
      points[at++] = 0;
      points[at++] = c;
    }
  }
}

/** From turning with the coil to lying flat, with the bend fading out evenly in between. */
function straighten(angle) {
  const u = clamp((angle + early) / (2 * early));
  return u === 0 ? angle : early * (2 * u - 2 * u ** 3 + u ** 4 - 1);
}

/** From one turning speed to another without a jolt, and exactly to a given place. */
function travel(from, to, seconds, t) {
  const way = to.turned - from.turned, a = from.speed * seconds, b = to.speed * seconds;
  return from.turned + a * t + t ** 3 * ((10 * way - 6 * a - 4 * b) + t * ((-15 * way + 8 * a + 7 * b) + t * (6 * way - 3 * a - 3 * b)));
}

const vertex = `#version 300 es
layout(location = 0) in vec3 place;
layout(location = 1) in vec3 facing;
layout(location = 2) in vec2 spot;
uniform mat3 room;
uniform vec2 half_;
uniform float depth, unit;
out vec3 normal, sight;
out vec2 at;
out float far;
void main() {
  vec3 p = room * place;
  float w = 1. - p.z / depth;
  normal = room * facing;
  sight = vec3(0., 0., depth) - p;
  at = spot;
  far = p.z;
  gl_Position = vec4(p.xy * unit / half_, -p.z / depth * .5 * w, w);
}`;

const fragment = `#version 300 es
precision highp float;
in vec3 normal, sight;
in vec2 at;
in float far;
uniform sampler2D art;
uniform vec3 paper, ink;
uniform vec2 crop, size;
uniform float shown, ring, radius, haze, bright;
out vec4 pixel;
void main() {
  vec3 n = normalize(normal), eye = normalize(sight);
  float towards = dot(n, eye);
  bool front = towards > 0.;
  vec3 blank = mix(paper, ink, .14);
  vec3 picture = mix(blank, texture(art, (at - .5) * crop + .5).rgb, shown);
  vec3 seen = front ? picture : mix(blank, picture, .34);
  // Flat on, a picture keeps exactly its own colours. Turned away it gets darker.
  float level = mix(mix(.4, .74, bright), 1., smoothstep(0., .8, abs(towards)));
  float shine = front ? pow(max(dot(reflect(-eye, n), normalize(vec3(-.72, .3, .62))), 0.), 26.) * .16 : 0.;
  seen = seen * level + shine * mix(1., .5, bright);
  // A hairline, so a dark picture still ends somewhere on a dark page. For the keyboard it is a frame.
  vec2 q = abs((at - .5) * size) - size * .5 + ${corner};
  float edge = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - ${corner}, soft = fwidth(edge), wide = max(soft * 1.1, .04 * ring);
  seen = mix(seen, ink, mix(.17, 1., ring) * smoothstep(-wide - soft, -wide, edge));
  // Further away it fades into the page.
  seen = mix(seen, paper, haze * (1. - smoothstep(-radius, radius * .75, far)));
  pixel = vec4(seen, 1.);
}`;

class Sheets {
  gl;
  at = {};
  buffers;
  blank;
  /** How well pictures seen from the side may be read. */
  fine;
  slots = 0;
  /** In the order they came in. */
  pictures = [];

  /** Throws when the browser has no WebGL 2 to offer. */
  constructor(canvas) {
    this.canvas = canvas;
    const gl = canvas.getContext("webgl2", { alpha: true, antialias: true, depth: true, premultipliedAlpha: true, powerPreference: "high-performance" });
    if (!gl) throw new Error("no webgl");
    this.gl = gl;
    const program = gl.createProgram();
    for (const [kind, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(kind);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error("no shader");
    gl.useProgram(program);
    for (let i = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) {
      const { name } = gl.getActiveUniform(program, i);
      this.at[name] = gl.getUniformLocation(program, name);
    }

    this.buffers = { points: gl.createBuffer(), spots: gl.createBuffer(), order: gl.createBuffer() };
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers.points);
    for (let i = 0; i < 2; i++) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, i * 12);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers.spots);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.buffers.order);

    // Asked once: every question makes the page wait for the graphics chip.
    const fine = gl.getExtension("EXT_texture_filter_anisotropic");
    this.fine = fine && { name: fine.TEXTURE_MAX_ANISOTROPY_EXT, most: Math.min(8, gl.getParameter(fine.MAX_TEXTURE_MAX_ANISOTROPY_EXT)) };
    this.blank = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.blank);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.enable(gl.DEPTH_TEST);
    gl.clearColor(0, 0, 0, 0);
  }

  /** Hands one picture to the graphics chip, with smaller copies so it stays calm at every size. */
  add(image, ratio, now) {
    const { gl, fine } = this, texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (fine) gl.texParameterf(gl.TEXTURE_2D, fine.name, fine.most);
    // It fills its sheet, like `object-fit: cover`.
    const own = image.width / image.height / ratio;
    this.pictures.push({ texture, crop: own > 1 ? [1 / own, 1] : [1, own], since: now });
    if (image instanceof ImageBitmap) image.close();
  }

  resize(width, height) {
    const { gl, canvas, at } = this;
    // Very large screens get a little less, to stay fluid.
    const density = Math.min(2, devicePixelRatio || 1, Math.sqrt(5e6 / (width * height)));
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(at.half_, width / 2, height / 2);
  }

  colours(paper, ink) {
    const { gl, at } = this;
    gl.uniform3fv(at.paper, paper);
    gl.uniform3fv(at.ink, ink);
    gl.uniform1f(at.bright, paper[0] * .3 + paper[1] * .6 + paper[2] * .1 > .5 ? 1 : 0);
  }

  /** The points of each sheet that never change: where it is in the picture, and which three make a triangle. */
  prepare(slots, { shape, ratio }) {
    const { gl } = this, wide = shape.across.length, spots = [], order = [];
    for (let slot = 0; slot < slots; slot++) for (let i = 0; i < wide; i++) {
      const u = shape.across[i] / ratio + .5, first = (slot * wide + i) * 2;
      spots.push(u, .5 - shape.up[i], u, .5 + shape.up[i]);
      if (i < wide - 1) order.push(first, first + 1, first + 2, first + 2, first + 1, first + 3);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers.spots);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(spots), gl.STATIC_DRAW);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(order), gl.STATIC_DRAW);
    this.slots = slots;
  }

  /** `whole`: every picture is here, so the strip starts over after the last. */
  draw(motion, now, whole, ringed) {
    const { gl, at, pictures } = this, { view, points, indices, shape, ratio, opened } = motion;
    if (indices.length > this.slots) this.prepare(indices.length, motion);
    const [a, b, c, d] = [Math.cos(view.tilt), Math.sin(view.tilt), Math.cos(view.swing), Math.sin(view.swing)];
    gl.uniformMatrix3fv(at.room, false, [c, b * d, -a * d, 0, a, b, d, -b * c, a * c]);
    gl.uniform1f(at.unit, view.unit);
    gl.uniform1f(at.depth, view.depth);
    gl.uniform1f(at.radius, motion.reach);
    gl.uniform1f(at.haze, .16 + .5 * opened);
    gl.uniform2f(at.size, ratio, 1);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers.points);
    gl.bufferData(gl.ARRAY_BUFFER, points, gl.DYNAMIC_DRAW);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const each = (shape.across.length - 1) * 6;
    indices.forEach((index, slot) => {
      const count = pictures.length, picture = count && whole ? pictures[motion.pick(index, count)] : pictures[index];
      gl.bindTexture(gl.TEXTURE_2D, picture?.texture ?? this.blank);
      gl.uniform2fv(at.crop, picture?.crop ?? [1, 1]);
      const t = picture ? Math.min(1, (now - picture.since) / 450) : 0;
      gl.uniform1f(at.shown, t * t * (3 - 2 * t));
      gl.uniform1f(at.ring, index === ringed ? 1 : 0);
      gl.drawElements(gl.TRIANGLES, each, gl.UNSIGNED_SHORT, slot * each * 2);
    });
  }

  /** Hands the graphics memory back at once. */
  drop() { this.gl.getExtension("WEBGL_lose_context")?.loseContext(); }
}

/**
 * Turns a `.wa-hero` into the spiral. Use `hero(host, { shape: "spiral" })` from gallery.js, which
 * falls back to another shape in browsers without WebGL 2; this one throws there.
 * @param {HTMLElement} host
 * @param {{ ratio?: number, drift?: number, loadMs?: number, openMs?: number, maxWaitMs?: number, onOpen?: () => void, onLost?: () => void }} [options]
 * @returns {() => void} stops it and cleans up
 */
export function spiral(host, { ratio = 1.6, drift = 1, loadMs = 1800, openMs = 2400, maxWaitMs, onOpen, onLost } = {}) {
  const pictures = picturesOf(host), canvas = document.createElement("canvas"), sheets = new Sheets(canvas);
  /** Which picture came in as which: the first to load is the first on the strip. */
  const arrived = [];
  canvas.className = "wa-hero-canvas";
  canvas.setAttribute("aria-hidden", "true");
  canvas.addEventListener("webglcontextlost", () => canvas.isConnected && onLost?.());
  host.append(canvas);

  return runStage(host, {
    total: pictures.length, maxWaitMs, onOpen,
    make(stage) {
      const motion = new SpiralMotion(ratio, pictures.length, loadMs, openMs, drift);
      let clock = 0, ring = null;
      const resize = () => { motion.resize(stage.width, stage.height); sheets.resize(stage.width, stage.height); };
      const pictureAt = strip => pictures[arrived[motion.pick(strip, arrived.length)]];
      resize();
      if (stage.calm) motion.skip();
      const most = Math.min(1400, motion.largest * Math.min(2, devicePixelRatio || 1) * 1.1);
      return {
        resize,
        load: index => openPicture(pictures[index].image.currentSrc || pictures[index].image.src, most),
        add(image, index) { sheets.add(image, ratio, clock); arrived.push(index); },
        paint: (paper, ink) => sheets.colours(paper, ink),
        frame(ms) {
          clock += ms;
          const { here, total, whole } = stage;
          if (whole && !here) return stage.show();
          motion.advance(ms, whole ? 1 : Math.min(here / motion.coil, here / total), stage.calm);
          sheets.draw(motion, clock, whole, ring);
          canvas.dataset.waSet = "";
          if (stage.calm || motion.opened > .7) stage.show();
        },
        get open() { return motion.phase === "open"; },
        roll: px => motion.push(px),
        grab: () => motion.grab(), drag: px => motion.drag(px), release: () => motion.release(),
        point(x, y, event) {
          if (!stage.calm) motion.look(x / stage.width * 2, y / stage.height * 2);
          const found = event.target === canvas ? motion.at(x, -y) : null;
          ring = null;
          motion.raise(found);
          canvas.style.cursor = found !== null && pictureAt(found)?.link ? "pointer" : "";
        },
        leave() { motion.raise(null); motion.look(0, 0); },
        press(x, y, event) {
          const found = event.target === canvas ? motion.at(x, -y) : null;
          if (found === null) return;
          // The real link does the rest: new tabs, routers, everything.
          const { ctrlKey, metaKey, shiftKey } = event, picture = pictureAt(found);
          (picture?.link ?? picture?.item)?.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, view: window, ctrlKey, metaKey, shiftKey }));
        },
        focus(index) {
          const strip = index === null ? -1 : arrived.indexOf(index);
          if (strip < 0) { motion.release(); motion.raise(null); ring = null; return; }
          motion.show(strip, arrived.length);
          ring = motion.lifted;
        },
        drop() { canvas.remove(); sheets.drop(); },
      };
    },
  });
}
