// Makes original artwork and sounds from nothing but numbers. Runs in Node and in the studio.
// Drawings use currentColor, so they take the site's own ink and follow its theme.

/** Repeatable random numbers: the same seed always gives the same picture. */
export function seeded(seed = 1) {
  let state = (seed * 2654435761) >>> 0 || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ state >>> 15, 1 | state);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

function noise(random, period) {
  const points = Array.from({ length: 64 }, random);
  return x => {
    const at = x / period, i = Math.floor(at), f = at - i, s = f * f * (3 - 2 * f);
    return points[(i % 64 + 64) % 64] * (1 - s) + points[((i + 1) % 64 + 64) % 64] * s;
  };
}

/** Cells of one shade, joined into runs so the file stays small. */
function cellsSvg(grid, columns, rows, shades) {
  const paths = shades.map(() => "");
  for (let y = 0; y < rows; y++) for (let x = 0; x < columns;) {
    const shade = grid[y * columns + x];
    let end = x + 1;
    while (end < columns && grid[y * columns + end] === shade) end++;
    if (shade) paths[shade - 1] += `M${x} ${y}h${end - x}v1H${x}z`;
    x = end;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${columns} ${rows}" fill="currentColor" shape-rendering="crispEdges">${
    paths.map((d, i) => d && `<path opacity="${shades[i]}" d="${d}"/>`).join("")}</svg>\n`;
}

const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + .5) / 16);
const dots = (x, y, amount) => amount > bayer[y % 4 * 4 + x % 4];

export const scenes = ["hills", "waves", "city", "clouds"];

/** A wide pixel landscape for a banner, a footer or an empty state. */
export function scene(kind = "hills", { seed = 1, columns = 180, rows = 48, sky = true } = {}) {
  const random = seeded(seed);
  const grid = new Uint8Array(columns * rows);
  const shades = [.16, .32, .55, .9];
  const set = (x, y, shade) => { if (x >= 0 && x < columns && y >= 0 && y < rows) grid[y * columns + x] = shade; };

  let moon = columns * .6;
  if (sky && kind !== "clouds") {
    for (let i = 0; i < columns / 7; i++) set(Math.floor(random() * columns), Math.floor(random() * rows * .6), 1 + Math.floor(random() * 3));
    const mx = Math.floor(columns * (.15 + random() * .7)), my = Math.floor(rows * .24), r = Math.max(3, Math.round(rows * .11));
    moon = mx;
    const bite = random() < .5 ? -1 : 1;
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
      if (x * x + y * y <= r * r && (x - bite * r * .55) ** 2 + (y + r * .3) ** 2 > r * r * .8) set(mx + x, my + y, 4);
    }
  }
  if (kind === "hills") {
    for (let layer = 0; layer < 3; layer++) {
      const wide = noise(random, 30 - layer * 5), fine = noise(random, 7), grit = noise(random, 2.2);
      for (let x = 0; x < columns; x++) {
        const top = Math.round(rows * (.4 + layer * .19) - (wide(x) - .4) * rows * .5 - (fine(x) - .5) * rows * .14 - (grit(x) - .5) * 2);
        for (let y = top; y < rows; y++) {
          const depth = (y - top) / (rows - top + 1);
          // Lit along the ridge, dissolving into dots toward the foot.
          set(x, y, y === top ? layer + 2 : dots(x, y, depth * 1.15) ? 0 : layer + 1);
        }
      }
    }
  } else if (kind === "waves") {
    const from = Math.floor(rows * .46);
    for (let x = 0; x < columns; x++) set(x, from, 2);
    for (let y = from + 1; y < rows; y++) {
      const near = (y - from) / (rows - from);
      // Dashes stretch and darken toward the viewer; under the moon they gather into its reflection.
      for (let x = -Math.floor(random() * 20); x < columns;) {
        const glow = Math.max(0, 1 - Math.abs(x - moon) / (5 + near * 13));
        const dash = Math.round(1 + random() * (2 + near * 9)), gap = Math.round((2 + random() * (5 + near * 16)) * (1 - glow * .75));
        for (let dx = 0; dx < dash; dx++) set(x + dx, y, glow > .25 ? 4 : near > .6 ? 3 : near > .25 ? 2 : 1);
        x += dash + Math.max(1, gap);
      }
    }
  } else if (kind === "city") {
    for (let layer = 0; layer < 2; layer++) for (let x = -2; x < columns;) {
      const width = 5 + Math.floor(random() * 9), gap = Math.floor(random() * 2);
      const height = Math.floor(rows * (layer ? .16 + random() * .36 : .34 + random() * .38));
      const top = rows - height, windows = random();
      for (let dx = 0; dx < width; dx++) for (let y = top; y < rows; y++) {
        const wall = dx === 0 || dx === width - 1 || y === top;
        const pane = dx % 2 === 1 && (y - top) % 3 === 2 && dx < width - 1;
        set(x + dx, y, wall ? layer + 2 : pane && layer && random() < windows ? 4 : layer ? 0 : 1);
      }
      if (layer && random() < .35) for (let y = 1; y < 5; y++) set(x + (width >> 1), top - y, 3);
      x += width + gap;
    }
  } else {
    for (let i = 0; i < columns / 30; i++) {
      const cx = random() * columns, cy = rows * (.2 + random() * .6), size = 8 + random() * 10;
      for (let puff = 0; puff < 6; puff++) {
        const px = cx + (puff - 2.5) * size * .55, r = size * (.35 + random() * .4) * (1 - Math.abs(puff - 2.5) * .16);
        for (let y = Math.floor(cy - r); y <= cy; y++) for (let x = Math.floor(px - r); x <= px + r; x++) {
          if ((x - px) ** 2 + (y - cy) ** 2 <= r * r) set(x, y, y < cy - r * .55 ? 3 : dots(x, y, .6) ? 2 : 1);
        }
      }
    }
  }
  return cellsSvg(grid, columns, rows, shades);
}

export const patterns = ["dots", "grid", "crosses", "steps", "grain"];

/** A tile that repeats without seams. Use it as a CSS mask over a colour, or inline. */
export function pattern(kind = "dots", { seed = 1, size = 24 } = {}) {
  const s = size, h = s / 2;
  const svg = (body, side = s) => `<svg xmlns="http://www.w3.org/2000/svg" width="${side}" height="${side}" viewBox="0 0 ${side} ${side}">${body}</svg>\n`;
  const line = d => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="1" shape-rendering="crispEdges"/>`;
  if (kind === "grid") return svg(line(`M.5 0V${s}M0 .5H${s}`));
  if (kind === "crosses") return svg(line(`M${h + .5} ${h - 3}v7M${h - 3} ${h + .5}h7`));
  if (kind === "steps") return svg(line(`M0 ${h + .5}h${h}V.5h${h}`));
  if (kind === "grain") {
    const random = seeded(seed), side = 96;
    let d = "";
    for (let i = 0; i < 900; i++) d += `M${Math.floor(random() * side)} ${Math.floor(random() * side)}h1v1h-1z`;
    return svg(`<path fill="currentColor" d="${d}"/>`, side);
  }
  return svg(`<circle cx="${h}" cy="${h}" r="1.2" fill="currentColor"/>`);
}

const hex = (r, g, b) => `#${[r, g, b].map(v => v.toString(16).padStart(2, "0")).join("")}`;

/** Shrinks a canvas or image to a grid of colours. null where it is see-through. */
export function pixelate(source, side = 12) {
  const w = source.naturalWidth || source.width, h = source.naturalHeight || source.height, crop = Math.min(w, h);
  // Halved step by step: one big shrink skips most of the picture.
  let from = document.createElement("canvas");
  from.width = from.height = crop;
  from.getContext("2d").drawImage(source, (w - crop) / 2, (h - crop) / 2, crop, crop, 0, 0, crop, crop);
  while (from.width > side) {
    const next = document.createElement("canvas");
    next.width = next.height = Math.max(side, Math.ceil(from.width / 2));
    next.getContext("2d", { willReadFrequently: true }).drawImage(from, 0, 0, next.width, next.width);
    from = next;
  }
  const { data } = from.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, side, side);
  return { side, colors: Array.from({ length: side * side }, (_, i) => data[i * 4 + 3] < 110 ? null : hex(data[i * 4], data[i * 4 + 1], data[i * 4 + 2])) };
}

/** The grid as an SVG. With `ink`, dark cells become the site's ink and light ones stay empty. */
export function pixelsSvg({ side, colors }, { ink = false } = {}) {
  const luma = c => c === null ? 1 : (parseInt(c.slice(1, 3), 16) * .3 + parseInt(c.slice(3, 5), 16) * .59 + parseInt(c.slice(5, 7), 16) * .11) / 255;
  if (ink) {
    const grid = colors.map(c => { const d = 1 - luma(c); return d < .15 ? 0 : d < .4 ? 1 : d < .65 ? 2 : d < .85 ? 3 : 4; });
    return cellsSvg(grid, side, side, [.25, .5, .75, 1]);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${side} ${side}" shape-rendering="crispEdges">${
    colors.map((c, i) => c ? `<path fill="${c}" d="M${i % side} ${Math.floor(i / side)}h1v1h-1z"/>` : "").join("")}</svg>\n`;
}

/** Letters or a sign drawn onto a canvas, to pixelate or dither. */
export function textMark(text, { font = "sans-serif", weight = 800, size = 512 } = {}) {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  canvas.width = canvas.height = size;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = "#000";
  ctx.font = `${weight} ${size}px ${font}`;
  let box = ctx.measureText(text);
  const fit = Math.min(size / (box.actualBoundingBoxLeft + box.actualBoundingBoxRight), size / (box.actualBoundingBoxAscent + box.actualBoundingBoxDescent)) * .98;
  ctx.font = `${weight} ${size * fit}px ${font}`;
  box = ctx.measureText(text);
  ctx.fillText(text, (size - box.actualBoundingBoxLeft - box.actualBoundingBoxRight) / 2 + box.actualBoundingBoxLeft, (size + box.actualBoundingBoxAscent - box.actualBoundingBoxDescent) / 2);
  return canvas;
}

/** A photo as one-colour dots on nothing. As a CSS mask it takes any colour and follows the theme. */
export function dither(source, { width = 640, cell = 2, contrast = 1.15, invert = false } = {}) {
  const w = source.naturalWidth || source.width, h = source.naturalHeight || source.height;
  const columns = Math.round(width / cell), rows = Math.round(columns * h / w);
  const small = document.createElement("canvas");
  small.width = columns;
  small.height = rows;
  const ctx = small.getContext("2d", { willReadFrequently: true });
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, 0, 0, columns, rows);
  const image = ctx.getImageData(0, 0, columns, rows);
  const light = Float32Array.from({ length: columns * rows }, (_, i) => {
    const [r, g, b, a] = image.data.subarray(i * 4, i * 4 + 4);
    const value = ((r * .3 + g * .59 + b * .11) / 255 - .5) * contrast + .5;
    return (invert ? 1 - value : value) * (a / 255) + (1 - a / 255);
  });
  // Atkinson: passes on only part of the error, which keeps blacks and whites clean.
  for (let y = 0; y < rows; y++) for (let x = 0; x < columns; x++) {
    const i = y * columns + x, on = light[i] < .5, error = (light[i] - (on ? 0 : 1)) / 8;
    for (const [dx, dy] of [[1, 0], [2, 0], [-1, 1], [0, 1], [1, 1], [0, 2]]) {
      if (x + dx >= 0 && x + dx < columns && y + dy < rows) light[i + dy * columns + dx] += error;
    }
    image.data.set([0, 0, 0, on ? 255 : 0], i * 4);
  }
  ctx.putImageData(image, 0, 0);
  const out = document.createElement("canvas");
  out.width = columns * cell;
  out.height = rows * cell;
  const large = out.getContext("2d");
  large.imageSmoothingEnabled = false;
  large.drawImage(small, 0, 0, out.width, out.height);
  return out;
}

export const sounds = ["tap", "tick", "flip", "pop", "land", "whoosh", "chime"];

/** A short interface sound as the bytes of a WAV file. */
export function sound(kind = "tap", { seed = 1, volume = .7 } = {}) {
  const rate = 44100, random = seeded(seed), tau = Math.PI * 2;
  const recipes = {
    tap: [.07, t => Math.sin(tau * (190 + 260 * Math.exp(-t * 160)) * t) * Math.exp(-t * 70) + hiss(.25) * Math.exp(-t * 420) * .7],
    tick: [.035, t => Math.sin(tau * 2300 * t) * Math.exp(-t * 230) * .5 + hiss(.8) * Math.exp(-t * 700) * .5],
    flip: [.1, t => hiss(.45) * (Math.exp(-t * 130) + .7 * Math.exp(-Math.abs(t - .045) * 260))],
    pop: [.11, t => Math.sin(tau * (320 * t + 2600 * t * t)) * Math.exp(-t * 42)],
    land: [.24, t => Math.sin(tau * (62 * t + 1.6 * (1 - Math.exp(-t * 45)))) * Math.exp(-t * 19) + hiss(.12) * Math.exp(-t * 90) * .6],
    whoosh: [.42, t => hiss(.05 + .3 * Math.sin(Math.PI * t / .42) ** 2) * Math.sin(Math.PI * t / .42) ** 2 * 1.4],
    chime: [.9, t => [[784, 1], [1175, .55], [1568, .3], [2349, .14]].reduce((sum, [hz, part], i) => sum + Math.sin(tau * hz * t) * part * Math.exp(-t * (5 + i * 2.6)), 0) * Math.min(1, t * 400)],
  };
  let held = 0;
  // Noise through a one-pole filter: a small number is dull, a large one bright.
  const hiss = bright => held += (random() * 2 - 1 - held) * bright;
  const [seconds, wave] = recipes[kind] ?? recipes.tap;
  const samples = Float32Array.from({ length: Math.round(seconds * rate) }, (_, i) => wave(i / rate));
  const peak = samples.reduce((most, s) => Math.max(most, Math.abs(s)), 1e-6);
  const bytes = new Uint8Array(44 + samples.length * 2), view = new DataView(bytes.buffer);
  const word = (at, text) => [...text].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  word(0, "RIFF"); view.setUint32(4, bytes.length - 8, true); word(8, "WAVEfmt ");
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, rate, true); view.setUint32(28, rate * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  word(36, "data"); view.setUint32(40, samples.length * 2, true);
  samples.forEach((s, i) => {
    // The last few milliseconds fade, so it never ends in a click.
    const tail = Math.min(1, (samples.length - i) / 200);
    view.setInt16(44 + i * 2, s / peak * volume * tail * 32767, true);
  });
  return bytes;
}
