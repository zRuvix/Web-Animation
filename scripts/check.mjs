// Films a page in a real browser and checks it.
//   node check.mjs http://localhost:3000 --out shots
//   node check.mjs site/index.html --out shots --scroll "#work"     also films that section scrolling in
//   node check.mjs site/index.html --out shots --click "#add"       also films what happens after pressing it
//   options: --storage "theme=light" (localStorage)  --only desktop|phone|calm  --frames 20  --size 300 (width of each frame)
// Makes desktop.png and phone.png (frames in time order) and prints what went wrong.
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { fail, readArgs } from "./lib/args.mjs";
import { openBrowser, wait } from "./lib/browser.mjs";

const args = readArgs();
const [target] = args._;
if (!target) fail("Give a page: check.mjs <address or html file> --out <folder>");
const url = /^(https?|file):/.test(target) ? target : existsSync(target) ? pathToFileURL(resolve(target)).href : fail(`Can't find ${target}`);
const out = resolve(args.out ?? "motion-check");
mkdirSync(out, { recursive: true });
const count = Math.max(4, +(args.frames ?? 20) || 20);

const runs = [
  { name: "desktop", width: 1280, height: 800 },
  { name: "phone", width: 390, height: 844, mobile: true },
  { name: "calm", width: 1280, height: 800, calm: true }, // a visitor who asked for less motion
].filter(({ name }) => !args.only || name === args.only);
if (!runs.length) fail("--only takes desktop, phone or calm.");

const storage = typeof args.storage === "string" ? args.storage.split(/=(.*)/s).slice(0, 2) : null;
const watcher = `
  ${storage ? `try { localStorage.setItem(${JSON.stringify(storage[0])}, ${JSON.stringify(storage[1] ?? "")}); } catch {}` : ""}
  window.__check = { locked: 0, opened: 0, wide: 0, stalls: [] };
  try { new PerformanceObserver(list => list.getEntries().forEach(e => e.duration > 120 && __check.stalls.push([Math.round(e.startTime), Math.round(e.duration)]))).observe({ type: "long-animation-frame", buffered: true }); } catch {}
  (function look() {
    const root = document.documentElement;
    if (root) {
      const locked = root.classList.contains("wa-locked") || root.classList.contains("wa-loading");
      if (locked) __check.locked ||= Date.now();
      else if (__check.locked) __check.opened ||= Date.now();
      __check.wide = Math.max(__check.wide, root.scrollWidth - root.clientWidth);
    }
    requestAnimationFrame(look);
  })();`;

/** Frames at even steps between two moments, on one picture. */
async function sheet(browser, frames, from, to, file, width) {
  const picks = Array.from({ length: count }, (_, i) => from + (to - from) * i / (count - 1))
    .map(time => [((time - from)).toFixed(2), (frames.findLast(frame => frame.time <= time) ?? frames[0]).data]);
  const page = await browser.page();
  await page.run(`window.picks = [], 0`);
  for (const pick of picks) await page.run(`picks.push(${JSON.stringify(pick)}), 0`);
  const data = await page.run(`(async () => {
    const images = await Promise.all(picks.map(async ([time, data]) => { const image = new Image(); image.src = "data:image/jpeg;base64," + data; await image.decode(); return [time, image]; }));
    const w = ${width}, h = Math.round(w * images[0][1].height / images[0][1].width), columns = ${width < 300 ? 10 : 5}, gap = 6;
    const canvas = document.createElement("canvas"); canvas.width = columns * (w + gap) - gap; canvas.height = Math.ceil(images.length / columns) * (h + gap) - gap;
    const ctx = canvas.getContext("2d"); ctx.fillStyle = "#c33"; ctx.fillRect(0, 0, canvas.width, canvas.height);
    images.forEach(([time, image], i) => { const x = i % columns * (w + gap), y = Math.floor(i / columns) * (h + gap); ctx.drawImage(image, x, y, w, h); ctx.fillStyle = "#c33"; ctx.fillRect(x, y, 42, 18); ctx.fillStyle = "#fff"; ctx.font = "12px sans-serif"; ctx.fillText(time + "s", x + 5, y + 13); });
    return canvas.toDataURL("image/png").split(",")[1]; })()`);
  writeFileSync(join(out, file), Buffer.from(data, "base64"));
  return file;
}

async function film({ name, width, height, mobile = false, calm = false }) {
  const browser = await openBrowser({ width, height });
  const problems = [], notes = [], frames = [];
  // Drawn at the very end: a second tab would put the page in the background, where browsers pause it.
  const strips = [];
  try {
    const page = await browser.page();
    page.on((method, params) => {
      if (method === "Page.screencastFrame") {
        frames.push({ time: params.metadata.timestamp, data: params.data });
        page.send("Page.screencastFrameAck", { sessionId: params.sessionId }).catch(() => {});
      }
      if (method === "Runtime.exceptionThrown") problems.push(`error: ${(params.exceptionDetails.exception?.description ?? params.exceptionDetails.text).split("\n").slice(0, 2).join(" ")}`);
      if (method === "Runtime.consoleAPICalled" && params.type === "error") problems.push(`console error: ${params.args.map(a => a.value ?? a.description ?? "").join(" ").slice(0, 240)}`);
      if (method === "Network.responseReceived" && params.response.status >= 400) problems.push(`${params.response.status}: ${params.response.url}`);
    });
    await Promise.all([page.send("Page.enable"), page.send("Runtime.enable"), page.send("Network.enable")]);
    await page.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile });
    if (calm) await page.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
    await page.send("Page.addScriptToEvaluateOnNewDocument", { source: watcher });
    await page.send("Page.bringToFront");
    const cast = () => page.send("Page.startScreencast", { format: "jpeg", quality: 82, maxWidth: width, maxHeight: height }).catch(() => {}); // refused while the page changes, or already filming
    const began = Date.now() / 1000;
    await page.send("Page.navigate", { url });
    for (let i = 0; i < 40 && !frames.length; i++) { await cast(); await wait(50); }

    let state;
    for (let i = 0; i < 150; i++) {
      await wait(100);
      state = await page.run("window.__check").catch(() => state);
      if (state?.opened || (!state?.locked && i > 25)) break;
    }
    await wait(1300);
    if (state?.locked && !state.opened) problems.push("the loader never opened within 15 seconds");
    if (state?.locked && state.opened) notes.push(`page fully open after ${(state.opened / 1000 - began).toFixed(1)}s`);
    if (calm && state?.locked && state.opened - state.locked > 700) problems.push("the loader still plays for a visitor who asked for less motion");
    const start = Math.max(began, frames[0]?.time ?? began);
    if (!calm && frames.length) strips.push([start, state?.opened ? state.opened / 1000 + .8 : start + 3, `${name}.png`]);

    if (typeof args.click === "string" && !calm) {
      const spot = await page.run(`(async () => { const e = document.querySelector(${JSON.stringify(args.click)}); if (!e) return null; e.scrollIntoView({ block: "center", behavior: "instant" }); await new Promise(r => setTimeout(r, 1500)); const b = e.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; })()`);
      if (!spot) problems.push(`nothing matches ${args.click}`);
      else {
        const from = Date.now() / 1000, mouse = { x: spot[0], y: spot[1], button: "left", clickCount: 1 };
        await page.send("Input.dispatchMouseEvent", { type: "mousePressed", ...mouse });
        await page.send("Input.dispatchMouseEvent", { type: "mouseReleased", ...mouse });
        await wait(2300);
        strips.push([from, from + 1.7, `${name}-click.png`]);
      }
    }
    if (typeof args.scroll === "string" && !calm) {
      const from = Date.now() / 1000;
      const found = await page.run(`(() => { const e = document.querySelector(${JSON.stringify(args.scroll)}); e?.scrollIntoView({ block: "center", behavior: "instant" }); return Boolean(e); })()`);
      if (!found) problems.push(`nothing matches ${args.scroll}`);
      else {
        await wait(2700);
        strips.push([from + .05, from + 2.5, `${name}-scroll.png`]);
      }
    }

    // Walk the whole page, then look for anything that never showed up.
    const end = await page.run(`(async () => {
      const root = document.documentElement;
      for (let y = 0, steps = 0; y < root.scrollHeight && steps < 60; y += innerHeight * .7, steps++) { scrollTo({ top: y, behavior: "instant" }); await new Promise(r => setTimeout(r, 90)); }
      scrollTo({ top: root.scrollHeight, behavior: "instant" });
      await new Promise(r => setTimeout(r, 2600));
      const label = e => e.tagName.toLowerCase() + (e.id ? "#" + e.id : e.classList[0] ? "." + e.classList[0] : "") + (e.dataset.wa ? " (" + e.dataset.wa + ")" : "");
      const hidden = [...document.querySelectorAll("[data-wa], [data-wa-each] > *")].filter(e => e.getClientRects().length && +getComputedStyle(e).opacity < .05);
      return { hidden: hidden.slice(0, 6).map(label), wide: Math.max(__check.wide, root.scrollWidth - root.clientWidth), stalls: __check.stalls, cover: Boolean(document.querySelector(".wa-loader")), covered: root.classList.contains("wa-loading") };
    })()`);
    if (end.hidden.length) problems.push(`still hidden at the end: ${end.hidden.join(", ")}`);
    if (end.wide > 0) problems.push(`the page got ${end.wide}px wider than the screen, so it can scroll sideways`);
    if (end.cover || end.covered) problems.push("the loader is still covering the page");
    if (end.stalls.length) notes.push(`frames over 120ms: ${end.stalls.slice(0, 6).map(([at, ms]) => `${ms}ms at ${(at / 1000).toFixed(1)}s`).join(", ")} (dev servers and three browsers at once exaggerate this)`);
    for (const [from, to, file] of strips) notes.push(await sheet(browser, frames, from, to, file, +args.size || (mobile ? 190 : 380)));
  } finally { await browser.close(); }
  return { name, problems: [...new Set(problems)], notes };
}

let bad = 0;
for (const { name, problems, notes } of await Promise.all(runs.map(film))) {
  bad += problems.length;
  console.log(`${name}: ${problems.length ? `${problems.length} problem${problems.length > 1 ? "s" : ""}` : "ok"}${notes.length ? ` | ${notes.join(" | ")}` : ""}`);
  problems.forEach(problem => console.log(`  - ${problem}`));
}
console.log(`Pictures are in ${out}`);
process.exitCode = bad ? 1 : 0;
