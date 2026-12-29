// Films a page in a real browser, checks it, and says how to fix what is wrong. It films on a clock of
// its own, so the pictures are exact even on a slow or busy computer.
//   node check.mjs http://localhost:3000             reads site.js and films all of it: the start, a group, every press
//   node check.mjs site/index.html --click "#add"    films this press instead     --scroll "#work"  this section instead
//   options: --out <folder>  --storage "theme=light" (localStorage)  --only desktop|phone|calm|pace  --frames 20  --size 300 (width of each frame)
// Makes pictures with frames in time order. A page without this kit works too, with --click and --scroll.
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { fail, readArgs } from "./lib/args.mjs";
import { openBrowser, wait } from "./lib/browser.mjs";

const args = readArgs();
const [target] = args._;
if (!target) fail("Give a page: check.mjs <address or html file> --out <folder>");
const url = /^(https?|file):/.test(target) ? target : existsSync(target) ? pathToFileURL(resolve(target)).href : fail(`Can't find ${target}`);
// Never inside the site, where it could be published by accident.
const out = resolve(args.out ?? join(tmpdir(), "web-animation-check", url.startsWith("file") ? basename(dirname(resolve(target))) : new URL(url).host.replace(/\W+/g, "-")));
mkdirSync(out, { recursive: true });
const count = Math.max(4, +(args.frames ?? 20) || 20);

const runs = [
  { name: "desktop", width: 1280, height: 800 },
  { name: "phone", width: 390, height: 844, mobile: true },
  { name: "calm", width: 1280, height: 800, calm: true }, // a visitor who asked for less motion
].filter(({ name }) => !args.only || name === args.only);
if (!runs.length && args.only !== "pace") fail("--only takes desktop, phone, calm or pace.");

/** What to do about each problem, so nobody has to guess. The first that matches is printed under it. */
const fixes = [
  [/still hidden at the end/, "It is waiting for its entrance. If it has `position: absolute` outside the page or `display: none`, take it out of marks. If nothing at all showed, web-motion.js didn't start: look for an error above."],
  [/never opened/, "Look for an error above. Otherwise a file in `assets` or a picture never finishes loading: lower maxMs."],
  [/with or without motion/, "Not from the motion: a long word, a picture or a fixed width in the site's own CSS. Tell the person, or fix it if they want that."],
  [/wider than the screen/, "Something enters from the side or flies over the edge. Put `overflow-x: clip` on <body>, or give that group rise, drop or unroll instead of tumble, deal or slide."],
  [/before the page is open/, "Shorten minMs in the loader (1400 as made), or raise the speed: --wa-speed .8 in style.css."],
  [/still covering the page/, "The loader hasn't finished: an error stopped it, or something else on the page removed its script."],
  [/still plays for a visitor/, "Use the kit's own loader options instead of a timer of your own; it already skips for them."],
  [/closed by itself/, "Not the site's fault. Close other heavy programs and run the same line again."],
  [/^404/, "The path is wrong. In site.js, paths are written as seen from site.js; in HTML, as seen from the page."],
  [/WebMotion.*(undefined|not defined)|reading 'start'/, "web-motion.js isn't on the page yet. In a framework, wait for it: see `wa:ready` in references/frameworks.md."],
  [/[Hh]ydrat/, "The kit started before the framework had taken over the page. Its script needs data-wait, and WebMotion.start() belongs in an effect: see references/frameworks.md."],
  [/isn't a selector/, "Correct that line in site.js."],
  [/nothing moved after/, "The selector is right but the site changed nothing, or changed something outside the list named in site.js. Check that the second selector holds the items themselves as its children."],
  [/matches nothing/, "Correct the selector."],
  [/CORS|cross-origin|tainted/i, "Pictures from another address need permission to be drawn. Host them on the site itself."],
];

const storage = typeof args.storage === "string" ? args.storage.split(/=(.*)/s).slice(0, 2) : null;
const stored = storage ? `try { localStorage.setItem(${JSON.stringify(storage[0])}, ${JSON.stringify(storage[1] ?? "")}); } catch {}` : "";

/**
 * The page gets a clock of its own, which only moves when it is told to. So every frame shows
 * exactly its moment, however busy this computer is.
 */
const clock = `${stored}(() => {
  const real = { raf: requestAnimationFrame.bind(window), timer: setTimeout.bind(window), clear: clearTimeout.bind(window) }, born = Date.now();
  let now = 0, id = 1e7, steps = 0;
  const frames = new Map(), timers = new Map(), mine = new WeakSet();
  performance.now = () => now;
  Date.now = () => born + Math.round(now);
  window.requestAnimationFrame = f => (frames.set(++id, f), id);
  window.cancelAnimationFrame = key => { frames.delete(key); };
  // What only wants to be next, not later, stays real: frameworks start up on it.
  window.setTimeout = (f, ms = 0, ...rest) => typeof f !== "function" || !(ms > 4) ? real.timer(f, ms, ...rest) : (timers.set(++id, { at: now + +ms, f: () => f(...rest) }), id);
  window.setInterval = (f, ms = 0, ...rest) => { const every = Math.max(16, +ms || 0); timers.set(++id, { at: now + every, every, f: () => typeof f === "function" && f(...rest) }); return id; };
  window.clearTimeout = window.clearInterval = key => { timers.delete(key) || real.clear(key); };
  const run = (f, ...rest) => { try { f(...rest); } catch (error) { reportError(error); } };
  // While the page changes inside a view transition, the browser holds pictures back until it gives the transition up.
  let changing = 0;
  const turn = Document.prototype.startViewTransition;
  if (turn) Document.prototype.startViewTransition = function (...change) {
    const transition = turn.apply(this, change), over = () => { changing--; };
    changing++;
    transition.updateCallbackDone.then(over, over);
    return transition;
  };
  const locked = () => { const root = document.documentElement; return root.classList.contains("wa-locked") || root.classList.contains("wa-loading") || document.querySelector(".wa-hero[data-wa-phase]")?.dataset.waPhase === "loading"; };
  // Where the page can't scroll sideways, being wider does no harm.
  const over = () => { const root = document.documentElement; return [root, document.body].some(e => e && /clip|hidden/.test(getComputedStyle(e).overflowX)) ? 0 : root.scrollWidth - root.clientWidth; };
  const state = window.__check = {
    over,
    wide: 0, locked: null, opened: null,
    async pass(ms) {
      const goal = now + ms;
      while (now < goal - .01 || changing && now < goal + 1500) {
        const by = now < goal - .01 ? Math.min(1000 / 60, goal - now) : 1000 / 60;
        now += by;
        for (const [key, timer] of [...timers].filter(([, timer]) => timer.at <= now).sort((a, b) => a[1].at - b[1].at)) {
          if (!timers.has(key)) continue;
          if (timer.every) timer.at = now + timer.every; else timers.delete(key);
          run(timer.f);
        }
        const due = [...frames.values()];
        frames.clear();
        due.forEach(f => run(f, now));
        for (const animation of document.getAnimations()) {
          const runs = animation.playState === "running", rate = animation.playbackRate;
          if (!runs && !mine.has(animation)) continue;
          if (animation.playState === "finished" || animation.playState === "idle" || animation.timeline !== document.timeline) continue;
          // New ones start with this frame. Those turned around by the page go on from where they were.
          const at = (mine.has(animation) || rate < 0 ? +animation.currentTime : 0) + (mine.has(animation) ? by * rate : 0);
          if (runs) animation.pause();
          mine.add(animation);
          const end = animation.effect?.getComputedTiming().endTime ?? 0;
          // A hair before the end counts as the end. Left there it would be over, but never finished.
          if (rate < 0 ? at <= .1 : at >= end - .1 && end !== Infinity) animation.finish(); else animation.currentTime = at;
        }
        if (locked()) state.locked ??= now; else if (state.locked !== null) state.opened ??= now;
        state.wide = Math.max(state.wide, over());
        // Lets the browser do its own part: promises, observers, layout.
        await new Promise(done => steps++ % 3 ? real.timer(done) : (real.raf(() => done()), real.timer(done, 60)));
      }
      return { now, locked: state.locked, opened: state.opened, covered: locked() };
    },
  };
})();`;

/** Some of the frames, at even steps, on one picture. */
async function sheet(browser, frames, file, width) {
  const picks = Array.from({ length: Math.min(count, frames.length) }, (_, i, { length } = { length: Math.min(count, frames.length) }) => frames[Math.round(i * (frames.length - 1) / Math.max(1, length - 1))]);
  const page = await browser.page();
  await page.run(`window.picks = [], 0`);
  for (const [at, data] of picks) await page.run(`picks.push(${JSON.stringify([((at - picks[0][0]) / 1000).toFixed(2), data])}), 0`);
  const data = await page.run(`(async () => {
    const images = await Promise.all(picks.map(async ([time, data]) => { const image = new Image(); image.src = "data:image/jpeg;base64," + data; await image.decode(); return [time, image]; }));
    const w = ${width}, h = Math.round(w * images[0][1].height / images[0][1].width), columns = ${width < 300 ? 10 : 5}, gap = 6;
    const canvas = document.createElement("canvas"); canvas.width = columns * (w + gap) - gap; canvas.height = Math.ceil(images.length / columns) * (h + gap) - gap;
    const ctx = canvas.getContext("2d"); ctx.fillStyle = "#c33"; ctx.fillRect(0, 0, canvas.width, canvas.height);
    images.forEach(([time, image], i) => { const x = i % columns * (w + gap), y = Math.floor(i / columns) * (h + gap); ctx.drawImage(image, x, y, w, h); ctx.fillStyle = "#c33"; ctx.fillRect(x, y, 42, 18); ctx.fillStyle = "#fff"; ctx.font = "12px sans-serif"; ctx.fillText(time + "s", x + 5, y + 13); });
    return canvas.toDataURL("image/png").split(",")[1]; })()`);
  writeFileSync(join(out, file), Buffer.from(data, "base64"));
  return join(out, file);
}

async function film(run, again = false) {
  const { name, width, height, mobile = false, calm = false } = run;
  // Without the graphics chip: fetching every picture back from it takes five times as long.
  const browser = await openBrowser({ width, height, flags: ["--disable-gpu", "--enable-unsafe-swiftshader"] });
  const problems = [], notes = [], shots = [];
  try {
    const page = await browser.page();
    let left = false;
    page.on((method, params) => {
      if (method === "Runtime.exceptionThrown") problems.push(`error: ${(params.exceptionDetails.exception?.description ?? params.exceptionDetails.text).split("\n").slice(0, 2).join(" ")}`);
      if (method === "Runtime.consoleAPICalled" && params.type === "error") problems.push(`console error: ${params.args.map(a => a.value ?? a.description ?? "").join(" ").slice(0, 240)}`);
      if (method === "Network.responseReceived" && params.response.status >= 400 && !/favicon|apple-touch/.test(params.response.url)) problems.push(`${params.response.status}: ${params.response.url}`);
      if (method === "Network.loadingFailed" && params.errorText === "net::ERR_FILE_NOT_FOUND") problems.push("404: a file the page asks for isn't there");
      if (method === "Page.frameNavigated" && !params.frame.parentId) left = true;
    });
    await Promise.all([page.send("Page.enable"), page.send("Runtime.enable"), page.send("Network.enable")]);
    await page.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile });
    if (calm) await page.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
    await page.send("Page.addScriptToEvaluateOnNewDocument", { source: clock });
    await page.send("Page.bringToFront");
    const { errorText } = await page.send("Page.navigate", { url });
    if (errorText) throw new Error(`Can't open ${url}: ${errorText}.${/^http/.test(url) ? " Is the dev server running?" : ""}`);
    for (let i = 0; i < 150 && await page.run("document.readyState").catch(() => "") !== "complete"; i++) await wait(100);
    await wait(/^http/.test(url) ? 900 : 250); // The framework, if there is one, takes over the page.

    const pass = ms => page.run(`__check.pass(${ms})`);
    let clip; // Set while a press is filmed, to look closely at what it changes.
    const shoot = async () => (await page.send("Page.captureScreenshot", { format: "jpeg", quality: 82, optimizeForSpeed: true, ...clip && { clip } })).data;
    /** Films from now on: a frame every `every` ms, until `stop` says so. */
    async function record(every, stop) {
      const frames = [];
      for (let state = await pass(1); ; state = await pass(every)) {
        if (!calm) frames.push([state.now, await shoot()]);
        if (stop(state)) return frames;
      }
    }
    const width_ = +args.size || (mobile ? 190 : 380);
    const keep = async (frames, file, says) => { if (!calm && frames.length) strips.push([frames, file, says]); };
    const strips = [];

    let state;
    const started = await record(110, now => { state = now; return now.now > 15000 || (now.opened !== null ? now.now > now.opened + 900 : now.locked === null && now.now > 2600); });
    keep(started, `${name}.png`);
    if (state.locked !== null && state.opened === null) problems.push("the loader never opened within 15 seconds");
    if (state.opened !== null && !calm) {
      notes.push(`open after ${(state.opened / 1000).toFixed(1)}s, not counting the download`);
      if (state.opened > 4600) problems.push(`it takes ${(state.opened / 1000).toFixed(1)}s before the page is open`);
    }
    if (calm && state.opened !== null && state.opened - state.locked > 700) problems.push("the loader still plays for a visitor who asked for less motion");

    if (!calm) {
      // What site.js says is there to film. Its presses on the desktop, one group everywhere.
      const plan = await page.run(`(() => {
        const site = window.waSite, shown = selector => { try { return [...document.querySelectorAll(selector)].some(e => e.getClientRects().length); } catch { return false; } };
        if (!site) return { presses: [], missing: [] };
        const presses = Object.entries(site.presses ?? {}), below = Object.entries(site.marks ?? {}).filter(([selector, kind]) => kind.startsWith("each") && shown(selector) && document.querySelector(selector).getBoundingClientRect().top > innerHeight * .6);
        return { group: below[0]?.[0], presses: presses.filter(([selector]) => shown(selector)).map(([selector, move]) => [selector, move.rearrange ?? move.flip ?? null]),
          missing: [...presses.map(([selector]) => selector), ...presses.flatMap(([, move]) => [move.to, move.rearrange, move.flip, move.open].filter(Boolean)), ...Object.keys(site.marks ?? {})].filter(selector => { try { return !document.querySelector(selector); } catch { return true; } }) };
      })()`);
      if (name === "desktop" && plan.missing.length) notes.push(`not on this page, which is fine if another page has it: ${plan.missing.join(", ")}`);
      const scroll = typeof args.scroll === "string" ? args.scroll : typeof args.click === "string" ? null : plan.group;
      const presses = typeof args.click === "string" ? [[args.click]] : name === "desktop" && !args.scroll ? plan.presses.slice(0, 4) : [];

      if (scroll) {
        const found = await page.run(`(() => { const e = document.querySelector(${JSON.stringify(scroll)}); e?.scrollIntoView({ block: "center", behavior: "instant" }); return Boolean(e); })()`);
        if (!found) problems.push(`"${scroll}" matches nothing`);
        else { let n = 0; keep(await record(110, () => ++n >= count), `${name}-scroll.png`); }
      }
      for (const [i, [selector, watched]] of presses.entries()) {
        // Of several alike the last: the first may already be the one that is chosen.
        const pick = `(() => { const shown = [...document.querySelectorAll(${JSON.stringify(selector)})].filter(e => e.getClientRects().length); return shown.length < 9 ? shown.at(-1) : shown[1]; })()`;
        if (!await page.run(`(() => { const e = ${pick}; e?.scrollIntoView({ block: "center", behavior: "instant" }); return Boolean(e); })()`)) { problems.push(`"${selector}" matches nothing`); continue; }
        await pass(1700);
        const spot = await page.run(`(() => {
          const e = ${pick};
          window.__moved = 0;
          const own = Element.prototype.animate;
          window.__own ??= Element.prototype.animate = function (...a) { __moved++; return own.apply(this, a); };
          if (e.matches("select")) { e.selectedIndex = (e.selectedIndex + 1) % e.options.length; e.dispatchEvent(new Event("change", { bubbles: true })); return "changed"; }
          const b = e.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; })()`);
        // Small changes on a large page would be lost in the picture.
        clip = watched && await page.run(`(() => {
          const all = [...document.querySelectorAll(${JSON.stringify(watched)}), ${pick}].map(e => e.getBoundingClientRect()).filter(b => b.width && b.bottom > 0 && b.top < innerHeight);
          let [x, y, r, b] = [Math.min(...all.map(b => b.left)) - 50, Math.min(...all.map(b => b.top)) - 60, Math.max(...all.map(b => b.right)) + 50, Math.max(...all.map(b => b.bottom)) + 60];
          [x, y, r, b] = [Math.max(0, x), Math.max(0, y), Math.min(innerWidth, r), Math.min(innerHeight, b)];
          return (r - x) * (b - y) < innerWidth * innerHeight * .7 ? { x: x + scrollX, y: y + scrollY, width: r - x, height: b - y, scale: 1 } : null;
        })()`) || undefined;
        left = false;
        const mouse = { x: spot[0], y: spot[1], button: "left", clickCount: 1 };
        if (spot !== "changed") {
          await page.send("Input.dispatchMouseEvent", { type: "mousePressed", ...mouse });
          await page.send("Input.dispatchMouseEvent", { type: "mouseReleased", ...mouse });
        }
        let n = 0;
        const file = `${name}-press${presses.length > 1 ? `-${i + 1}` : ""}.png`;
        keep(await record(85, () => ++n >= count).catch(() => []), file, selector);
        clip = undefined;
        await pass(600).catch(() => {});
        if (left) { notes.push(`pressing "${selector}" leaves the page, so what followed wasn't checked`); break; }
        if (watched && !await page.run("window.__moved ?? 1").catch(() => 1)) problems.push(`nothing moved after pressing "${selector}"`);
      }
    }

    // Walk the whole page, then look for anything that never showed up.
    const tall = await page.run("[document.documentElement.scrollHeight, innerHeight]");
    for (let y = 0, i = 0; y < tall[0] && i < 40; y += tall[1] * .7, i++) { await page.run(`scrollTo({ top: ${y}, behavior: "instant" })`); await pass(90); }
    await page.run('scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" })');
    await pass(2400);
    const end = await page.run(`(() => {
      const root = document.documentElement;
      const label = e => e.tagName.toLowerCase() + (e.id ? "#" + e.id : e.classList[0] ? "." + e.classList[0] : "") + (e.dataset.wa ? " (" + e.dataset.wa + ")" : "");
      const hidden = [...document.querySelectorAll("[data-wa], [data-wa-each] > *")].filter(e => e.getClientRects().length && +getComputedStyle(e).opacity < .05 && !e.closest("[aria-hidden=true]"));
      return { hidden: hidden.slice(0, 6).map(label), wide: Math.max(__check.wide, __check.over()), still: __check.over(), cover: Boolean(document.querySelector(".wa-loader")), covered: root.classList.contains("wa-loading") };
    })()`);
    if (end.hidden.length) problems.push(`still hidden at the end: ${end.hidden.join(", ")}`);
    if (end.still > 0) problems.push(`the page itself is ${end.still}px wider than the screen, with or without motion`);
    else if (end.wide > 0) problems.push(`the page got ${end.wide}px wider than the screen, so it can scroll sideways`);
    if (end.cover || end.covered) problems.push("the loader is still covering the page");
    // Drawn at the very end: a second tab puts the page in the background, where browsers pause it.
    for (const [frames, file, says] of strips) shots.push([await sheet(browser, frames, file, width_), says]);
  } catch (error) {
    // A dev server reloads the page once when it has found all its packages. Browsers close by themselves, rarely.
    if (!again && /closed by itself|navigated or closed|context was destroyed|active page|Cannot find context/.test(error.message)) { await browser.close(); return film(run, true); }
    problems.push(`error: ${error.message.split("\n")[0]}`);
  } finally { await browser.close(); }
  return { name, problems: [...new Set(problems)], notes, shots };
}

/** Counts late frames without filming, and next to an empty page: a busy computer drops frames too. */
async function pace() {
  const browser = await openBrowser({ width: 1280, height: 800 });
  const count = `window.__late = []; (() => { let last = 0; requestAnimationFrame(function look(now) { if (last) __late.push([now, now - last]); last = now; requestAnimationFrame(look); }); })();
    window.__slow = []; try { new PerformanceObserver(list => list.getEntries().forEach(e => e.scripts.forEach(s => s.duration > 25 && __slow.push([Math.round(s.duration), (s.sourceURL || "the page").split("/").pop() + (s.sourceFunctionName ? " " + s.sourceFunctionName : "")])))).observe({ type: "long-animation-frame", buffered: true }); } catch {}`;
  try {
    const run = async (address, ms) => {
      const page = await browser.page();
      await page.send("Page.enable");
      await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
      await page.send("Page.addScriptToEvaluateOnNewDocument", { source: stored + count });
      await page.send("Page.bringToFront");
      await page.send("Page.navigate", { url: address });
      await wait(ms);
      const found = await page.run(`(() => { const frames = __late.filter(([at]) => at > 900).map(f => f[1]).sort((a, b) => a - b), usual = frames[frames.length >> 1] ?? 16.7; return { all: frames.length, usual, late: frames.filter(ms => ms > Math.max(24, usual * 1.6)).length, longest: Math.round(frames.at(-1) ?? 0), slow: __slow.sort((a, b) => b[0] - a[0]).slice(0, 3) }; })()`);
      await page.send("Page.close").catch(() => {}); // It would go on drawing beside the next one.
      return found;
    };
    const share = ({ late, all }) => late / Math.max(1, all) * 100, problems = [];
    const bad = () => share(site) - share(empty) > 6 || site.longest > 200 && site.longest > empty.longest * 3;
    const empty = await run("data:text/html,<canvas></canvas>", 3000);
    let site = await run(url, 6500);
    // Something else on this computer may have been in the way: only twice in a row counts.
    if (bad()) site = await run(url, 6500);
    const slow = site.slow.map(([ms, what]) => `${what} ${ms}ms`).join(", ");
    if (bad()) problems.push(`it stutters: ${site.late} of ${site.all} frames came late, the longest took ${site.longest}ms${slow ? `. Slowest scripts: ${slow}` : ""}`);
    return { name: "smooth", problems, shots: [], notes: [`${site.late} of ${site.all} frames late in the first 6 seconds, the longest ${site.longest}ms (an empty page here: ${empty.late} of ${empty.all}, ${empty.longest}ms)`] };
  } finally { await browser.close(); }
}
fixes.push([/it stutters/, "Make large pictures smaller (twice their size on the page is enough), don't animate width, height, top, filter or box-shadow, and load heavy scripts after wa:done. A dev server is always slower than the built site."]);

let bad = 0;
const results = await Promise.all(runs.map(run => film(run)));
if (!args.only || args.only === "pace") results.push(await pace()); // By itself, so the filming doesn't slow it down.
for (const { name, problems, notes } of results) {
  bad += problems.length;
  console.log(`${name}: ${problems.length ? `${problems.length} problem${problems.length > 1 ? "s" : ""}` : "ok"}${notes.length ? ` | ${notes.join(" | ")}` : ""}`);
  for (const problem of problems) {
    console.log(`  - ${problem}`);
    const fix = fixes.find(([pattern]) => pattern.test(problem));
    if (fix) console.log(`    Fix: ${fix[1]}`);
  }
}
const shots = results.flatMap(({ shots }) => shots);
if (shots.length) {
  console.log(`\nOpen every one of these. Frames run left to right, with the time in red:`);
  for (const [file, says] of shots) console.log(`  ${file}${says ? `   pressing ${says}` : ""}`);
  console.log(`Look for: anything cut off, empty, overlapping or unreadable; a colour that isn't the site's; a long time in which nothing moves; a last frame that differs from the page as it was.`);
}
process.exitCode = bad ? 1 : 0;
