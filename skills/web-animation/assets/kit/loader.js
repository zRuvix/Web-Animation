import { prefersLess, readStyle, span } from "./curves.js";
import { exits, fitScreen } from "./exits.js";
import { indicators } from "./indicators.js";
import { startReveal } from "./reveal.js";
import { letters } from "./text.js";

/**
 * Counts real loading: the page's fonts and images, plus any `assets`. Resolves whatever fails, so one bad file can't trap a visitor.
 * @param {HTMLElement} content
 * @param {string[]} assets
 */
export function trackLoading(content, assets = []) {
  const jobs = new Map();
  const image = src => {
    const picture = new Image();
    picture.src = src;
    return picture.decode();
  };
  document.fonts && jobs.set("fonts", document.fonts.ready);
  for (const src of assets) jobs.set(src, /\.(png|jpe?g|webp|avif|gif|svg)([?#]|$)/i.test(src) || src.startsWith("data:image") ? image(src) : fetch(src).then(response => response.blob()));
  const state = { loaded: 0, total: 0, get fraction() { return this.total ? this.loaded / this.total : 1; } };
  const counted = new Set();
  const wait = () => jobs.forEach((job, key) => {
    if (counted.has(key)) return;
    counted.add(key);
    state.total++;
    Promise.resolve(job).catch(() => {}).then(() => { state.loaded++; });
  });
  const look = () => content.querySelectorAll("img").forEach(picture => {
    // A lazy image below the screen won't load until it is near, so don't wait for it.
    const src = picture.currentSrc || picture.src;
    if (src && !jobs.has(src) && (picture.loading !== "lazy" || picture.getBoundingClientRect().top < innerHeight)) jobs.set(src, picture.decode());
  });
  look();
  wait();
  // Pages built by a script bring their pictures a moment later.
  const watcher = new MutationObserver(() => { look(); wait(); });
  watcher.observe(content, { childList: true, subtree: true });
  state.stop = () => watcher.disconnect();
  return state;
}

/**
 * Covers the page while it loads, then opens it and starts the entrances.
 *
 *   runLoader({ indicator: "board", exit: "iris", text: "Acme" })
 *
 * indicator  pixels | counter | board | draw | pile | fill | block | dominoes | mosaic | drum
 * exit       tiles | blinds | split | iris | fall | doors | peel | dissolve | steps | lift
 * text, image, images, svg   what the indicator shows (see references/loaders.md)
 * words      short words that change as loading goes on: ["Hello", { text: "नमस्ते", lang: "hi" }]
 * assets     extra files to wait for
 * minMs      shortest time on screen, so the motion can be read
 * maxMs      longest wait before opening anyway
 * once       "session" shows it once per visit, "always" on every full load
 * content    what is underneath; everything else in <body> by default
 *
 * @param {{
 *   indicator?: string, exit?: string, text?: string, image?: string, images?: string[], svg?: string,
 *   words?: (string | { text: string, lang?: string })[], assets?: string[], minMs?: number, maxMs?: number,
 *   once?: "session" | "always", content?: HTMLElement, onDone?: () => void
 * }} [options]
 * @returns {{ done: Promise<void>, stop: () => void }}
 */
export function runLoader({
  indicator = "pixels", exit = "tiles", words = [], assets = [], minMs = 1400, maxMs = 8000,
  once = "session", content = document.body, onDone, ...show
} = {}) {
  const root = document.documentElement;
  root.dataset.waReady = "";
  const seen = () => { try { return sessionStorage.getItem("wa-seen"); } catch { return null; } };
  if (prefersLess() || (once === "session" && seen())) {
    root.classList.remove("wa-loading");
    const stop = startReveal(content);
    onDone?.();
    return { done: Promise.resolve(), stop };
  }

  const style = readStyle();
  const loader = document.createElement("div");
  loader.className = "wa-loader";
  loader.dataset.phase = "loading";
  loader.setAttribute("role", "status");
  loader.setAttribute("aria-label", "Loading");
  const cover = loader.appendChild(document.createElement("canvas"));
  const stage = loader.appendChild(document.createElement("div"));
  stage.className = "wa-stage";
  loader.style.background = "var(--wa-bg)";
  document.body.append(loader);
  root.classList.add("wa-locked");
  root.classList.remove("wa-loading");
  // The page underneath can't be tabbed into while it is covered.
  const under = (content === document.body ? [...document.body.children] : [content]).filter(node => node !== loader && !node.inert && !/^(SCRIPT|STYLE|LINK|TEMPLATE)$/.test(node.tagName));
  under.forEach(node => { node.inert = true; });
  const restore = history.scrollRestoration;
  if (!location.hash) {
    history.scrollRestoration = "manual";
    scrollTo(0, 0);
  }

  const mark = (indicators[indicator] ?? indicators.pixels)(stage, { ...show, style, ...(indicator === "drum" && { words }) });
  if (indicator === "drum") words = []; // The drum shows them itself.
  const loading = trackLoading(content, [...assets, ...[show.image, ...(show.images ?? [])].filter(Boolean)]);

  let wordBox = null, word = -1;
  if (words.length) {
    wordBox = document.createElement("div");
    wordBox.className = "wa-words";
    wordBox.dataset.with = indicator;
    wordBox.setAttribute("aria-hidden", "true");
    stage.append(wordBox);
  }
  function say(index) {
    if (!wordBox || index === word) return;
    word = index;
    wordBox.querySelectorAll(".wa-leave").forEach(node => node.remove());
    wordBox.lastElementChild?.classList.add("wa-leave");
    if (index >= words.length) return;
    const { text, lang } = typeof words[index] === "string" ? { text: words[index] } : words[index];
    const line = document.createElement("span");
    if (lang) line.lang = lang;
    line.append(letters(text).fragment);
    wordBox.append(line);
  }

  let frame = 0, hurried = false, stopReveal = () => {}, stopped = false;
  const hurry = event => { if (event.type !== "keydown" || event.key === "Escape" || event.key === "Enter") hurried = true; };
  addEventListener("pointerdown", hurry);
  addEventListener("keydown", hurry);

  function cleanUp() {
    cancelAnimationFrame(frame);
    loading.stop();
    removeEventListener("pointerdown", hurry);
    removeEventListener("keydown", hurry);
    mark.stop?.();
    loader.remove();
    under.forEach(node => { node.inert = false; });
    root.classList.remove("wa-locked");
    history.scrollRestoration = restore;
  }

  const done = new Promise(resolve => {
    const startedAt = performance.now();
    let finishing = false, opening = null, openedAt = 0, last = 0;

    function open() {
      if (stopped) return;
      // Counted once it has really played, so a remount doesn't skip it.
      try { sessionStorage.setItem("wa-seen", "1"); } catch { /* private mode */ }
      const { width, height } = fitScreen(cover);
      opening = (exits[exit] ?? exits.tiles)(width, height, style);
      openedAt = performance.now();
      opening.draw(cover.getContext("2d"), 0);
      loader.style.background = "none";
      loader.dataset.phase = "opening";
      under.forEach(node => { node.inert = false; });
      mark.leave(opening.delayAt(width / 2, height / 2));
      stopReveal = startReveal(content, { delayAt: (x, y) => openedAt - performance.now() + opening.delayAt(x, y), until: openedAt + opening.ms });
    }

    function tick(now) {
      const time = now - startedAt;
      if (!finishing) {
        const real = hurried || time > maxMs ? 1 : loading.fraction;
        // Time and downloads count together; it never claims more than has loaded.
        const target = Math.min(real, hurried ? 1 : span(time, 0, minMs));
        last = Math.max(last, target);
        mark.set(last, real < span(time, 0, minMs));
        if (last < 1) say(Math.min(words.length - 1, Math.floor(last * words.length)));
        else {
          finishing = true;
          if (words.length) say(words.length - 1);
          setTimeout(() => {
            if (indicator !== "pixels") return;
            say(words.length); // The picture lands where the word was.
          }, 260 * style.speed);
          loading.stop();
          mark.finish().then(open);
        }
      }
      mark.frame?.(now);
      if (opening) {
        const ctx = cover.getContext("2d");
        ctx.clearRect(0, 0, cover.width, cover.height);
        if (now - openedAt >= opening.ms) {
          cleanUp();
          document.dispatchEvent(new CustomEvent("wa:done"));
          onDone?.();
          return resolve();
        }
        opening.draw(ctx, Math.max(0, now - openedAt));
        if (wordBox && indicator !== "pixels") say(words.length);
      }
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
  });

  return {
    done,
    /** For frameworks: call when the component goes away. */
    stop() {
      stopped = true;
      if (loader.isConnected) cleanUp();
      stopReveal();
    },
  };
}
