import { glide, mix, span } from "./curves.js";

/*
 * What shows the loading. Each is built once and gives:
 *   set(progress, waiting)  0 to 1, never more than what has really loaded
 *   frame(now)              optional, called every frame
 *   finish()                plays its ending; resolves when the screen may open
 *   leave(delay)            gets out of the way as the opening reaches the middle
 * To add one, write the same functions.
 */
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

const loadImage = async src => {
  const image = new Image();
  if (new URL(src, location.href).origin !== location.origin) image.crossOrigin = "anonymous";
  image.src = src;
  await image.decode();
  return image;
};

function element(className, parent) {
  const node = document.createElement("div");
  node.className = className;
  parent?.append(node);
  return node;
}

/** The picture twice: one colour per pixel, and full size with the corners cut. */
async function readPicture({ image, text }, side, size, { ink, bg, corner, under }, stage) {
  const photo = document.createElement("canvas");
  photo.width = photo.height = size * 2;
  const large = photo.getContext("2d");
  large.beginPath();
  large.roundRect(0, 0, photo.width, photo.height, photo.width * corner * .9);
  large.clip();
  large.imageSmoothingQuality = "high";
  if (image) {
    const picture = await loadImage(image);
    const { naturalWidth: w, naturalHeight: h } = picture;
    if (under) {
      large.fillStyle = under;
      large.fillRect(0, 0, photo.width, photo.height);
    }
    // Filled from the middle. Drawn whole, as an SVG without a size of its own can't be cut from.
    const scale = photo.width / (Math.min(w, h) || photo.width);
    const [wide, high] = [(w || photo.width) * scale, (h || photo.width) * scale];
    large.drawImage(picture, (photo.width - wide) / 2, (photo.height - high) / 2, wide, high);
  } else {
    large.fillStyle = mix(ink, ink, 0);
    large.fillRect(0, 0, photo.width, photo.height);
    large.fillStyle = mix(bg, bg, 0);
    const mark = [...text].slice(0, 2).join("");
    const { fontFamily, fontWeight } = getComputedStyle(stage);
    let px = photo.width * .78;
    const font = () => { large.font = `${fontWeight} ${px}px ${fontFamily}`; return large.measureText(mark); };
    let box = font();
    const wide = box.actualBoundingBoxLeft + box.actualBoundingBoxRight;
    px *= Math.min(1, photo.width * .7 / wide, photo.width * .66 / (box.actualBoundingBoxAscent + box.actualBoundingBoxDescent));
    box = font();
    // Centred by the ink of the letters, not by their line box.
    large.fillText(mark,
      (photo.width - box.actualBoundingBoxLeft - box.actualBoundingBoxRight) / 2 + box.actualBoundingBoxLeft,
      (photo.height + box.actualBoundingBoxAscent - box.actualBoundingBoxDescent) / 2);
  }
  const small = document.createElement("canvas");
  small.width = small.height = side;
  const tiny = small.getContext("2d", { willReadFrequently: true });
  tiny.fillStyle = mix(bg, bg, 0);
  tiny.fillRect(0, 0, side, side);
  tiny.imageSmoothingQuality = "high";
  tiny.drawImage(photo, 0, 0, side, side);
  const { data } = tiny.getImageData(0, 0, side, side);
  return { photo, pixels: Array.from({ length: side * side }, (_, i) => [data[i * 4], data[i * 4 + 1], data[i * 4 + 2]]) };
}

export const indicators = {
  /** A bar of pixels turns over, then the same pixels tumble into a picture that flips to the real one. */
  pixels(stage, { style, image, text = document.title }) {
    const { ink, line, soft, steep, speed, corner } = style;
    const side = 12, columns = side * 3, rows = side / 3;
    const pixel = 6, pitch = 9, barDrop = 66, card = 132;
    const flipMs = 340 * speed, gatherMs = 520 * speed, spreadMs = 200 * speed, turnMs = 860 * speed;
    const turnAt = gatherMs + spreadMs;
    const ease = t => glide(t, steep);
    const canvas = stage.appendChild(document.createElement("canvas"));
    const ctx = canvas.getContext("2d");
    const litAt = new Float64Array(columns).fill(Infinity);
    let picture = null, progress = 0, waiting = false, gatherAt = Infinity, leaveAt = Infinity, width = 0, height = 0;
    const ready = readPicture({ image, text }, side, card, style, stage).then(result => { picture = result; }).catch(() => {});

    const size = () => {
      const ratio = Math.min(2, devicePixelRatio || 1);
      width = stage.clientWidth;
      height = stage.clientHeight;
      canvas.width = Math.ceil(width * ratio);
      canvas.height = Math.ceil(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    };
    size();
    const resized = new ResizeObserver(size);
    resized.observe(stage);

    const cut = (across, down) => corner > 0 && (across % (side - 1) === 0) && (down % (side - 1) === 0);

    /** A pixel mid-flip: `turn` counts half turns, and it is edge-on halfway through each. */
    function flipped(x, y, size, turn, radius, fill, upright) {
      const thin = size * Math.abs(Math.cos(turn * Math.PI));
      const [w, h] = upright ? [thin, size] : [size, thin];
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.roundRect(x - w / 2, y - h / 2, w, h, Math.min(radius, thin / 2));
      ctx.fill();
    }
    function slot(column, row) {
      const scale = Math.min(1, (width - 48) / (columns * pitch));
      return {
        x: width / 2 + (column - (columns - 1) / 2) * pitch * scale,
        y: height / 2 + barDrop + (row - (rows - 1) / 2) * pitch * scale,
        size: pixel * scale,
      };
    }
    function drawBar(now) {
      const reached = Math.round(progress * columns);
      for (let column = 0; column < columns; column++) {
        if (column < reached && litAt[column] === Infinity) litAt[column] = Math.max(now, (litAt[column - 1] ?? -Infinity) + 14);
        for (let row = 0; row < rows; row++) {
          const { x, y, size } = slot(column, row);
          const start = litAt[column] + row * 26;
          const turn = start === Infinity ? 0 : ease(span(now, start, start + flipMs));
          ctx.globalAlpha = waiting && column === reached ? .6 + .4 * Math.sin(now / 170) : 1;
          flipped(x, y, size, turn, size * corner, mix(...(turn < .5 ? [line, line] : [ink, ink]), 0));
        }
      }
      ctx.globalAlpha = 1;
    }
    function drawGathering(t) {
      const unit = card / side;
      for (let column = 0; column < columns; column++) for (let row = 0; row < rows; row++) {
        // Three neighbouring columns of the bar stack into one column of the picture.
        const across = Math.floor(column / 3);
        const down = column % 3 * rows + row;
        const from = slot(column, row);
        const late = (across / side * .7 + (side - 1 - down) / side * .3) * spreadMs;
        const p = ease(span(t, late, late + gatherMs));
        const x = from.x + (width / 2 + (across + .5 - side / 2) * unit - from.x) * p;
        const y = from.y + (height / 2 + (down + .5 - side / 2) * unit - from.y) * p - Math.sin(Math.PI * p) * (18 + column % 5 * 9);
        const size = from.size + ((cut(across, down) ? 0 : unit + .5) - from.size) * p;
        const color = picture?.pixels[down * side + across] ?? ink;
        flipped(x, y, size, p * (2 + column % 2), size * corner * (1 - p), mix(ink, color, span(p, .3, .9)), column % 2 === 0);
      }
    }
    /** The picture as a card turned by `angle`: pixels on the front, the real thing on the back. */
    function drawCard(angle, lift) {
      const cos = Math.cos(angle), sin = Math.sin(angle);
      const project = (x, y) => {
        const near = 620 / (620 - x * sin);
        return [x * cos * near, y * near];
      };
      ctx.save();
      ctx.translate(width / 2, height / 2 - lift * 26);
      ctx.rotate(lift * -.1);
      ctx.scale(1 + lift * .22, 1 + lift * .22);
      if (cos > 0 || !picture) {
        const unit = card / side;
        for (let i = 0; i < side * side; i++) {
          const across = i % side, down = Math.floor(i / side);
          if (cut(across, down)) continue;
          const left = (across - side / 2) * unit, top = (down - side / 2) * unit;
          const right = left + unit + .5, bottom = top + unit + .5;
          ctx.fillStyle = mix(picture?.pixels[i] ?? ink, soft, Math.abs(sin) * .35);
          ctx.beginPath();
          for (const [x, y] of [[left, top], [right, top], [right, bottom], [left, bottom]]) ctx.lineTo(...project(x, y));
          ctx.fill();
        }
      } else {
        // Thin upright strips, each scaled for its distance.
        const strips = 66, { photo } = picture;
        for (let i = 0; i < strips; i++) {
          const [a, top] = project(card * (.5 - i / strips), -card / 2);
          const [b] = project(card * (.5 - (i + 1) / strips), -card / 2);
          ctx.drawImage(photo, photo.width * i / strips, 0, photo.width / strips, photo.height, a, top, Math.max(0, b - a) + .5, -top * 2);
        }
      }
      ctx.restore();
    }

    return {
      set(value, stuck) { progress = value; waiting = stuck; },
      frame(now) {
        ctx.clearRect(0, 0, width, height);
        const t = now - gatherAt;
        if (t < 0 || gatherAt === Infinity) return drawBar(now);
        if (t < turnAt) return drawGathering(t);
        const turn = span(t, turnAt, turnAt + turnMs);
        const leaving = leaveAt === Infinity ? 0 : ease(span(now, leaveAt, leaveAt + 300 * speed));
        // A clean half turn that swings a little past flat before settling.
        const face = ease(span(turn, 0, .72)) + .07 * Math.sin(Math.PI * span(turn, .5, 1));
        if (leaving < 1) drawCard(Math.PI * (face + leaving / 2), Math.sin(Math.PI * ease(turn)));
      },
      async finish() {
        await Promise.race([ready, wait(1500)]);
        // Let the last pixels finish turning before the bar comes apart.
        await wait(flipMs * .8);
        gatherAt = performance.now();
        await wait(turnAt + turnMs * .82);
      },
      leave(delay) { leaveAt = performance.now() + delay - 40; },
      stop() { resized.disconnect(); },
    };
  },

  /** A big counter on digit wheels that turns in beats, like a machine, up to 100. */
  counter(stage, { style: { spring, glide, speed } }) {
    const count = element("wa-count", stage);
    const strips = [0, 1, 2].map(() => {
      const wheel = document.createElement("span");
      wheel.className = "wa-wheel";
      const strip = wheel.appendChild(document.createElement("span"));
      strip.className = "wa-strip";
      strip.style.setProperty("--digit", 0);
      count.append(wheel);
      return strip;
    });
    strips.forEach((strip, i) => { strip.style.transition = `transform ${520 * speed}ms ${spring} ${(2 - i) * 45}ms`; });
    let beatAt = 0, shown = 0;
    const turn = value => {
      shown = value;
      String(value).padStart(3, "0").split("").forEach((digit, i) => strips[i].style.setProperty("--digit", digit));
    };
    return {
      set(progress) {
        const now = performance.now();
        const value = Math.floor(progress * 100);
        if (value === shown || value === 100 || now - beatAt < 300 * speed) return;
        beatAt = now;
        turn(value);
      },
      async finish() {
        await wait(Math.max(0, 300 * speed - (performance.now() - beatAt)));
        turn(100);
        await wait(760 * speed);
      },
      leave(delay) {
        [...count.children].forEach((wheel, i) => wheel.animate(
          { transform: ["none", "translateY(-110%)"] }, { duration: 340 * speed, delay: Math.max(0, delay - 260 * speed) + i * 50, easing: glide, fill: "forwards" }));
      },
    };
  },

  /** A station board: letters flick through the alphabet and settle on the name as things load. */
  board(stage, { style: { speed }, text = document.title }) {
    const name = [...text.toUpperCase()].slice(0, 12);
    const board = element("wa-board", stage);
    board.style.setProperty("--count", name.length);
    const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    const flickMs = 95 * speed;
    const half = (cell, part, character) => {
      const node = element(`wa-half wa-${part}`, cell);
      node.textContent = character;
      return node;
    };
    const cells = name.map((target, i) => {
      const cell = element(target === " " ? "wa-cell wa-gap" : "wa-cell", board);
      return { cell, target, now: " ", top: half(cell, "top", " "), low: half(cell, "low", " "), at: i * 34, settled: target === " ", busy: false };
    });
    let progress = 0, done = false;

    /** The old top half falls forward, and the new bottom half lands under it. */
    function flick(item, next, ms) {
      item.busy = true;
      const { cell, top, low, now } = item;
      const falling = half(cell, "top", now);
      const landing = half(cell, "low", next);
      top.textContent = next;
      item.now = next;
      falling.animate({ transform: ["rotateX(0deg)", "rotateX(-90deg)"] }, { duration: ms / 2, easing: "ease-in", fill: "forwards" });
      landing.animate({ transform: ["rotateX(90deg)", "rotateX(0deg)"] }, { duration: ms / 2, delay: ms / 2, easing: "ease-out", fill: "both" })
        .finished.then(() => { low.textContent = next; falling.remove(); landing.remove(); item.busy = false; }).catch(() => {});
    }
    return {
      set(value) { progress = value; },
      frame(now) {
        cells.forEach((item, i) => {
          if (item.settled || item.busy || now < item.at) return;
          const may = done || progress >= (i + 1) / cells.length;
          if (may) item.settled = true;
          item.at = now + flickMs * .25;
          const guess = alphabet[Math.floor(Math.random() * alphabet.length)];
          flick(item, may ? item.target : guess, may ? flickMs * 2.2 : flickMs);
        });
      },
      async finish() {
        done = true;
        while (cells.some(item => !item.settled || item.busy)) await wait(30);
        await wait(420 * speed);
      },
      leave(delay) {
        cells.forEach(({ cell }, i) => cell.animate(
          { transform: ["none", "rotateX(90deg)"], opacity: [1, 1, 0] },
          { duration: 260 * speed, delay: Math.max(0, delay - 260 * speed) + i * 18, easing: "ease-in", fill: "forwards" }));
      },
    };
  },

  /** Your logo is drawn line by line, fills in, then runs back out. Give `svg` as markup or a same-origin file. */
  draw(stage, { style: { glide, speed }, svg }) {
    const holder = element("wa-draw", stage);
    let shapes = [], progress = 0;
    const place = () => shapes.forEach((shape, i) => {
      const own = Math.min(1, Math.max(0, progress * shapes.length - i));
      shape.style.strokeDashoffset = 1 - own;
      shape.style.visibility = own ? "visible" : "hidden"; // A round cap would show as a dot.
    });
    const ready = (async () => {
      const markup = !svg ? '<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="44" fill="none" stroke="currentColor" stroke-width="6"/></svg>'
        : svg.trim().startsWith("<") ? svg : await fetch(svg).then(response => response.text());
      const drawing = new DOMParser().parseFromString(markup, "text/html").querySelector("svg");
      if (!drawing) return;
      drawing.querySelectorAll("script, foreignObject").forEach(node => node.remove());
      drawing.setAttribute("aria-hidden", "true");
      holder.append(drawing);
      shapes = [...drawing.querySelectorAll("path, circle, ellipse, rect, line, polyline, polygon")].filter(shape => !shape.closest("defs, clipPath, mask"));
      const units = drawing.viewBox.baseVal?.width || drawing.clientWidth || 100;
      for (const shape of shapes) {
        const paint = getComputedStyle(shape);
        if (paint.stroke === "none") {
          shape.style.stroke = paint.fill === "none" ? "currentColor" : paint.fill;
          shape.style.strokeWidth = units / 90;
          shape.dataset.outline = "";
        } else if (!shape.hasAttribute("stroke") && !shape.style.stroke) shape.style.stroke = "currentColor";
        shape.setAttribute("pathLength", 1);
        shape.style.strokeDasharray = "1 1";
        shape.style.fillOpacity = 0;
      }
      place();
    })().catch(() => {});
    return {
      set(value) { progress = value; place(); },
      async finish() {
        await Promise.race([ready, wait(1500)]);
        progress = 1;
        place();
        for (const shape of shapes) shape.animate({ fillOpacity: [0, 1] }, { duration: 420 * speed, easing: "ease-out", fill: "forwards" });
        await wait(620 * speed);
      },
      leave(delay) {
        const start = Math.max(0, delay - 420 * speed);
        for (const shape of shapes) {
          shape.animate({ fillOpacity: [1, 0] }, { duration: 160 * speed, delay: start, fill: "forwards" });
          shape.animate({ strokeDashoffset: [0, -1] }, { duration: 420 * speed, delay: start, easing: glide, fill: "forwards" });
        }
      },
    };
  },

  /** Sheets are dealt onto a pile, one per share of the loading. Give `images` for real pictures. */
  pile(stage, { style: { glide, spring, speed }, images = [], text = "" }) {
    const pile = element("wa-pile", stage);
    const count = images.length ? Math.min(8, Math.max(images.length, 3)) : 6;
    const lean = i => (i * 47 % 17 - 8) * 1.1;
    const sheets = [];
    const deal = i => {
      const sheet = element("wa-sheet", pile);
      const src = images.length ? images[i % images.length] : null;
      if (src) sheet.append(Object.assign(new Image(), { src, alt: "" }));
      else if (i === count - 1) sheet.textContent = [...text].slice(0, 2).join("");
      const from = i % 2 ? 1 : -1;
      const rest = `translate(${i * 29 % 13 - 6}px, ${i * 31 % 11 - 5}px) rotate(${lean(i)}deg)`;
      sheet.style.transform = rest;
      sheet.animate(
        { transform: [`translate(${from * 62}vw, 34vh) rotate(${from * 70}deg)`, rest] },
        { duration: 620 * speed, easing: glide });
      sheets.push(sheet);
    };
    let progress = 0, nextAt = 0;
    return {
      set(value) { progress = value; },
      frame(now) {
        if (sheets.length >= count || now < nextAt || progress < sheets.length / count) return;
        nextAt = now + 120 * speed;
        deal(sheets.length);
      },
      async finish() {
        progress = 1;
        while (sheets.length < count) await wait(30);
        await wait(660 * speed);
        // Knocked square on the table.
        sheets.forEach(sheet => sheet.animate({ transform: "none" }, { duration: 420 * speed, easing: spring, fill: "forwards" }));
        await wait(480 * speed);
      },
      leave(delay) {
        [...sheets].reverse().forEach((sheet, i) => {
          const side = i % 2 ? 1 : -1;
          sheet.animate({ transform: `translate(${side * 70}vw, -40vh) rotate(${side * 55}deg)` },
            { duration: 420 * speed, delay: Math.max(0, delay - 420 * speed) + i * 26, easing: "cubic-bezier(.6, 0, .9, .4)", fill: "forwards" });
        });
      },
    };
  },

  /** The name fills with ink like a glass, its surface moving, and drains as the page opens. */
  fill(stage, { style: { speed, steep }, text = document.title }) {
    const box = element("wa-fill", stage);
    box.style.setProperty("--count", Math.max(3, [...text].length));
    const empty = element("wa-fill-empty", box), full = element("wa-fill-full", box);
    empty.textContent = full.textContent = text;
    let progress = 0, level = 0, drainAt = Infinity, before = 0;
    const behind = 130; // ms the ink needs to follow
    return {
      set(value) { progress = value; },
      frame(now) {
        level += (progress - level) * (1 - Math.exp(-Math.min(50, now - before) / behind));
        before = now;
        const drained = drainAt === Infinity ? 0 : glide(span(now, drainAt, drainAt + 420 * speed), steep);
        const surface = 94 - level * 86;
        const swell = 5 * (1 - level * .6);
        const top = Array.from({ length: 25 }, (_, i) => `${i / 24 * 100}% ${(surface + Math.sin(i / 24 * 9 + now / 210) * swell + Math.sin(i / 24 * 5 - now / 330) * swell * .6 + drained * 130).toFixed(2)}%`);
        full.style.clipPath = `polygon(${top.join(",")}, 100% 115%, 0 115%)`;
        empty.style.opacity = 1 - drained;
      },
      // Until the ink is at the top, and a moment to read the name.
      async finish() { progress = 1; await wait(Math.max(0, behind * Math.log((1 - level) / .02)) + 240 * speed); },
      leave(delay) { drainAt = performance.now() + Math.max(0, delay - 380 * speed); },
    };
  },

  /** A block tips over and over toward the middle, once per share of the loading. */
  block(stage, { style: { speed }, text = document.title }) {
    const track = element("wa-track", stage), block = element("wa-block", track);
    block.textContent = [...text][0] ?? "";
    // Whole turns, so the letter lands upright; one is enough to cross half a phone.
    const steps = stage.clientWidth < 700 ? 4 : 8;
    track.style.setProperty("--steps", steps);
    let done = 0, progress = 0, moving = false;
    const rest = n => `translateX(${(n - steps) * 100}%) rotate(${n * 90}deg)`;
    block.style.transform = rest(0);
    async function tip() {
      moving = true;
      const n = done++;
      // Turn about the lower front corner: move it there, turn, and move back.
      const turn = angle => `translateX(${(n - steps) * 100}%) translate(50%, 50%) rotate(${angle}deg) translate(-50%, -50%) rotate(${n * 90}deg)`;
      const roll = block.animate({ transform: [turn(0), turn(90)] }, { duration: 230 * speed, easing: "cubic-bezier(.5, 0, .85, .5)" });
      block.style.transform = rest(done);
      await roll.finished.catch(() => {});
      block.animate({ scale: ["1.06 .92", "1 1"] }, { duration: 130 * speed, easing: "ease-out" });
      moving = false;
    }
    return {
      set(value) { progress = value; },
      frame() {
        track.style.setProperty("--done", done / steps);
        if (!moving && done < steps && progress * steps >= done + .5) tip();
      },
      async finish() {
        progress = 1;
        while (done < steps || moving) await wait(20);
        await wait(380 * speed);
      },
      leave(delay) {
        const start = Math.max(0, delay - 320 * speed);
        track.animate({ "--line": [1, 0], opacity: [1, 1, 0] }, { duration: 320 * speed, delay: start, fill: "forwards" });
        block.animate({ scale: [1, 0], rotate: ["0deg", "90deg"] }, { duration: 320 * speed, delay: start, easing: "cubic-bezier(.6, 0, .9, .4)", fill: "forwards" });
      },
    };
  },

  /** A row of dominoes goes over one by one, then stands up again in a wave. */
  dominoes(stage, { style: { spring, speed } }) {
    const row = element("wa-dominoes", stage);
    const pieces = Array.from({ length: 13 }, () => element("wa-domino", row));
    let progress = 0, fallen = 0, nextAt = 0;
    const lean = i => i === pieces.length - 1 ? 90 : 66;
    return {
      set(value) { progress = value; },
      frame(now) {
        if (fallen >= pieces.length || now < nextAt || progress * pieces.length < fallen + .5) return;
        nextAt = now + 62 * speed;
        const i = fallen++;
        pieces[i].animate({ transform: ["rotate(0deg)", `rotate(${lean(i)}deg)`] }, { duration: 260 * speed, easing: "cubic-bezier(.55, 0, .9, .5)", fill: "forwards" });
      },
      async finish() {
        progress = 1;
        while (fallen < pieces.length) await wait(20);
        await wait(340 * speed);
        pieces.forEach((piece, i) => piece.animate({ transform: [`rotate(${lean(i)}deg)`, "rotate(0deg)"] },
          { duration: 560 * speed, delay: (pieces.length - 1 - i) * 26 * speed, easing: spring, fill: "forwards" }));
        await wait(760 * speed);
      },
      leave(delay) {
        pieces.forEach((piece, i) => piece.animate({ scale: ["1 1", "1 0"] },
          { duration: 240 * speed, delay: Math.max(0, delay - 330 * speed) + i * 12, easing: "ease-in", fill: "forwards" }));
      },
    };
  },

  /** A picture in sixteen tiles that turn over in a scattered order until it is whole. */
  mosaic(stage, { style, image, text = document.title }) {
    const { spring, speed } = style;
    const board = element("wa-mosaic", stage);
    const side = 4, count = side * side;
    const order = Array.from({ length: count }, (_, i) => i * 7 % count);
    const tiles = Array.from({ length: count }, (_, i) => {
      const tile = element("wa-tile", board);
      tile.style.backgroundPosition = `${i % side / (side - 1) * 100}% ${Math.floor(i / side) / (side - 1) * 100}%`;
      return tile;
    });
    readPicture({ image, text }, side, 240, { ...style, corner: 0, under: mix(style.bg, style.line, .55) }, stage)
      .then(({ photo }) => board.style.setProperty("--picture", `url(${photo.toDataURL()})`)).catch(() => {});
    let progress = 0, turned = 0, nextAt = 0;
    return {
      set(value) { progress = value; },
      frame(now) {
        if (turned >= count || now < nextAt || progress * count < turned + .5) return;
        nextAt = now + 55 * speed;
        const i = order[turned++];
        const turn = angle => `perspective(400px) rotate${i % 2 ? "Y" : "X"}(${angle}deg)`;
        // It changes sides while it is edge-on, so the picture is never seen backwards.
        tiles[i].animate({ transform: [turn(0), turn(90)] }, { duration: 170 * speed, easing: "ease-in" }).finished.then(() => {
          tiles[i].dataset.face = "";
          tiles[i].animate({ transform: [turn(-90), turn(0)] }, { duration: 460 * speed, easing: spring });
        }).catch(() => {});
      },
      async finish() {
        progress = 1;
        while (turned < count) await wait(20);
        await wait(520 * speed);
        board.dataset.whole = "";
        await wait(520 * speed);
      },
      leave(delay) {
        tiles.forEach((tile, i) => tile.animate({ scale: [1, 0], opacity: [1, 1, 0] },
          { duration: 260 * speed, delay: Math.max(0, delay - 340 * speed) + (i % side + Math.floor(i / side)) * 22, easing: "ease-in", fill: "forwards" }));
      },
    };
  },

  /** Words on a turning drum that stops at the name. Give `words`, and `text` for the last one. */
  drum(stage, { style: { spring, speed }, words = [], text = document.title }) {
    const lines = [...words, text].map(word => typeof word === "string" ? { text: word } : word);
    const drum = element("wa-drum", stage), angle = 34;
    const longest = Math.max(...lines.map(line => [...line.text].length));
    drum.style.setProperty("--count", Math.max(4, longest));
    const faces = lines.map(({ text, lang }) => {
      const face = element("wa-face", drum);
      face.textContent = text;
      if (lang) face.lang = lang;
      return face;
    });
    let at = -1, turnedAt = 0;
    const turn = to => {
      at = to;
      turnedAt = performance.now();
      faces.forEach((face, i) => {
        const away = i - to;
        face.style.transition = `transform ${520 * speed}ms ${spring}, opacity ${300 * speed}ms`;
        face.style.transform = `rotateX(${Math.max(-90, Math.min(90, -away * angle))}deg) translateZ(1.75em)`;
        face.style.opacity = away === 0 ? 1 : Math.abs(away) === 1 ? .22 : Math.abs(away) === 2 ? .07 : 0;
      });
    };
    turn(0);
    return {
      set(progress) {
        const to = Math.min(lines.length - 1, Math.floor(progress * lines.length));
        if (to > at && performance.now() - turnedAt > 190 * speed) turn(at + 1);
      },
      async finish() {
        while (at < lines.length - 1) { await wait(170 * speed); turn(at + 1); }
        await wait(700 * speed);
      },
      leave(delay) {
        setTimeout(() => {
          turn(at + 3);
          faces.forEach(face => { face.style.opacity = 0; });
        }, Math.max(0, delay - 260 * speed));
      },
    };
  },
};
