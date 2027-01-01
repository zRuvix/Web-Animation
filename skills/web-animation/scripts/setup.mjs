// Looks at a site in a real browser, decides what should move and how, and puts it in.
//   node setup.mjs <site folder>                     says what it would do, changes nothing
//   node setup.mjs <site folder> --write             does it
//   node setup.mjs <site folder> --page http://localhost:3000 --write     for React, Next.js, Vue… with the dev server running
// Options: --only loader,entrances,presses,hero    just these
//          --kind shop (see: setup.mjs --kinds)    --mood heavy     --name "Rye"
//          --indicator fill   --exit lift   --no-loader
//          --hero spiral|ring|orbit|wave|tunnel|fan
//          --again    decides anew and writes over site.js and style.css. Without it both are kept
//          --undo     takes everything out again
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, rmdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { webMotion } from "./bundle.mjs";
import { headCode } from "../assets/kit/head.js";
import { fail, readArgs } from "./lib/args.mjs";
import { openBrowser, wait } from "./lib/browser.mjs";
import { look } from "./lib/look.js";
import { contrast, makeStyle, moods } from "./lib/make-style.js";
import { chooseLoader, kinds } from "./lib/recipes.js";

const args = readArgs();
if (args.kinds) {
  for (const [name, { mood, loaders, why }] of Object.entries(kinds)) console.log(`${name.padEnd(10)} ${mood.padEnd(9)} ${(loaders[0] ?? "no loader").padEnd(17)} ${why}`);
  process.exit();
}
const here = path => fileURLToPath(new URL(path, import.meta.url));
const folder = resolve(args._[0] ?? fail("Give the site's folder: setup.mjs <folder> [--write]"));
if (!statSync(folder, { throwIfNoEntry: false })?.isDirectory()) fail(`${folder} isn't a folder.`);
const slash = path => path.replaceAll("\\", "/");
const shapes = ["spiral", "ring", "orbit", "wave", "tunnel", "fan"], parts = ["loader", "entrances", "presses", "hero"];
const only = typeof args.only === "string" ? args.only.split(/[, ]+/) : null;
if (only?.some(part => !parts.includes(part))) fail(`--only takes ${parts.join(", ")}.`);
if (args.kind && !kinds[args.kind]) fail(`No kind "${args.kind}". There is: ${Object.keys(kinds).join(", ")}`);
if (args.mood && !moods[args.mood]) fail(`No mood "${args.mood}". There is: ${Object.keys(moods).join(", ")}`);
if (args.hero === true) args.hero = "spiral";
if (args.hero && !shapes.includes(args.hero)) fail(`No hero shape "${args.hero}". There is: ${shapes.join(", ")}`);
const wants = part => part === "hero" ? Boolean(args.hero) || Boolean(only?.includes("hero")) : !only || only.includes(part);

// What kind of project is it, and where do its files go?
const pack = existsSync(join(folder, "package.json")) ? JSON.parse(readFileSync(join(folder, "package.json"), "utf8")) : null;
const uses = name => Boolean(pack?.dependencies?.[name] ?? pack?.devDependencies?.[name]);
const find = (...paths) => paths.map(path => join(folder, path)).find(existsSync);
const kit = (() => {
  if (uses("next")) {
    const layout = find(...["src/app", "app"].flatMap(at => ["tsx", "jsx", "js"].map(end => `${at}/layout.${end}`)));
    return { name: layout ? "Next.js" : "Next.js with a pages folder", files: "public/motion", from: "/motion/", waits: true, layout };
  }
  if (uses("nuxt")) return { name: "Nuxt", files: "public/motion", from: "/motion/", waits: true };
  if (uses("@sveltejs/kit")) return { name: "SvelteKit", files: "static/motion", from: "/motion/", waits: true, html: find("src/app.html") };
  if (uses("astro")) return { name: "Astro", files: "public/motion", from: "/motion/" };
  if (["@remix-run/react", "@react-router/dev", "gatsby", "@tanstack/react-start"].some(uses)) return { name: "a server-rendered React app", files: "public/motion", from: "/motion/", waits: true };
  if (pack && find("index.html") && (uses("vite") || uses("parcel") || uses("react") || uses("vue") || uses("svelte"))) return { name: "a single-page app", files: "public/motion", from: "/motion/", html: find("index.html") };
  return { name: "plain HTML", files: "motion", plain: true };
})();
const files = join(folder, kit.files), siteFile = join(files, "site.js");
const skip = /^(node_modules|\..+|dist|build|out|coverage|vendor|motion)$/;
function pagesIn(root, found = []) {
  for (const name of readdirSync(root)) {
    const path = join(root, name);
    const info = statSync(path, { throwIfNoEntry: false });
    if (info?.isDirectory()) {
      if (!skip.test(name) && !existsSync(join(path, "SKILL.md")) && found.length < 200) pagesIn(path, found);
    } else if (/\.html?$/i.test(name) && /<\/head>/i.test(readFileSync(path, "utf8"))) {
      found.push(path);
    }
  }
  return found;
}
const pages = kit.plain ? pagesIn(folder).sort((a, b) => /index\.html?$/i.test(b) - /index\.html?$/i.test(a) || a.length - b.length) : [];
if (kit.plain && !pages.length) fail(`No HTML page with a <head> in ${folder}. If this is a project with a dev server, run setup on the folder that has package.json.`);

// The lines in <head>. They come back out by their marks.
const block = (from, more = "") => `<!-- web-animation -->
  <script src="${from}site.js"></script>
  <link rel="stylesheet" href="${from}style.css">
  <link rel="stylesheet" href="${from}motion.css">
  <script defer src="${from}web-motion.js"${more}></script>
  <!-- /web-animation -->`;
const blockAt = /[ \t]*<!-- web-animation -->[\s\S]*?<!-- \/web-animation -->\r?\n?/;
const headTags = `<head>
        <script src="/motion/site.js" />
        <link rel="stylesheet" href="/motion/style.css" />
        <link rel="stylesheet" href="/motion/motion.css" />
        <script defer src="/motion/web-motion.js" data-wait="" />
      </head>`;
const component = kit.layout && join(dirname(kit.layout), `motion.${kit.layout.endsWith(".tsx") ? "tsx" : "jsx"}`);
const typed = kit.layout?.endsWith(".tsx");
const componentCode = `"use client";

import { useEffect } from "react";
${typed ? `
declare global {
  interface Window { WebMotion?: { start: () => () => void } }
}
` : ""}
/** Starts public/motion once React has taken over the page. What it does is all in public/motion/site.js. */
export function Motion() {
  useEffect(() => {
    let stop${typed ? ": (() => void) | undefined" : ""};
    const begin = () => { stop = window.WebMotion?.start(); };
    if (window.WebMotion) begin();
    else addEventListener("wa:ready", begin, { once: true });
    return () => {
      removeEventListener("wa:ready", begin);
      stop?.();
    };
  }, []);
  return null;
}
`;

if (args.undo) {
  for (const page of [...pages, ...(kit.html ? [kit.html] : [])]) {
    const text = readFileSync(page, "utf8");
    if (blockAt.test(text)) { writeFileSync(page, text.replace(blockAt, "")); console.log(`Cleaned ${slash(relative(folder, page))}`); }
  }
  for (const name of ["site.js", "style.css", "motion.css", "web-motion.js"]) rmSync(join(files, name), { force: true });
  try { rmdirSync(files); } catch { /* something of the site's own is in there, or it never existed */ }
  if (kit.layout) {
    const at = slash(relative(folder, kit.layout)), text = readFileSync(kit.layout, "utf8");
    // Exactly what --write put in, and nothing the person changed since.
    const clean = [headTags, "<Motion />", 'import { Motion } from "./motion";'].reduce((rest, part) => rest.replace(new RegExp(`(\\r?\\n)?[ \\t]*${part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\n/g, "\\r?\\n")}`), ""), text);
    if (clean !== text) { writeFileSync(kit.layout, clean); console.log(`Cleaned ${at}. On <html>, suppressHydrationWarning is left: it does no harm, and your theme may need it.`); }
    if (/\/motion\/site\.js|<Motion\b/.test(clean)) console.log(`${at} has been changed since: take the /motion/ lines in <head>, <Motion /> and its import out by hand.`);
    else if (existsSync(component) && readFileSync(component, "utf8") === componentCode) { rmSync(component); console.log(`Deleted ${slash(relative(folder, component))}`); }
  }
  console.log(`Removed the kit from ${kit.files}.`);
  process.exit();
}

// Look at the site.
const address = typeof args.page === "string" ? args.page : kit.plain ? null : fail(`This is ${kit.name}. Start its dev server (${pack.scripts?.dev ? "npm run dev" : pack.scripts?.start ? "npm start" : "see package.json"}), then run this again with --page and the address it prints, for example --page http://localhost:${kit.name === "a single-page app" || kit.name === "SvelteKit" ? 5173 : kit.name === "Astro" ? 4321 : 3000}`);
const views = address ? [/^(https?|file):/.test(address) ? address : pathToFileURL(resolve(address)).href] : pages.slice(0, 8).map(page => pathToFileURL(page).href);
const browser = await openBrowser({ width: 1280, height: 800 });
let facts = [], dark = null;
const strays = {};
try {
  const page = await browser.page();
  await Promise.all([page.send("Page.enable"), page.send("Runtime.enable"), page.send("Network.enable")]);
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
  // An earlier setup would hide the page as it really is.
  await page.send("Network.setBlockedURLs", { urls: ["*/motion/site.js", "*/motion/web-motion.js", "*/motion/motion.css"] });
  const open = async url => {
    const { errorText } = await page.send("Page.navigate", { url });
    if (errorText) fail(`Can't open ${url}: ${errorText}.${/^http/.test(url) ? " Is the dev server running?" : ""}`);
    for (let i = 0; i < 100 && await page.run("document.readyState").catch(() => "") !== "complete"; i++) await wait(100);
    // A dev server builds the page first, and the page then builds itself.
    let text = 0;
    for (let i = 0; i < 60 && (text = await page.run("document.body?.innerText.trim().length ?? 0").catch(() => 0)) < 40; i++) await wait(250);
    if (text < 40) fail(`${url} shows ${text ? `only "${await page.run("document.body.innerText.trim()")}"` : "nothing"}. Nothing was changed. Open it in a browser: it has to work before it can be animated.`);
    // Pictures below the screen load when they come near.
    await page.run(`(async () => { for (let y = 0, i = 0; y < document.documentElement.scrollHeight && i < 24; y += innerHeight, i++) { scrollTo({ top: y, behavior: "instant" }); await new Promise(r => setTimeout(r, 60)); } scrollTo({ top: 0, behavior: "instant" }); await new Promise(r => setTimeout(r, 350)); })()`);
  };
  for (const url of views) {
    await open(url);
    facts.push(await page.run(`(${look})()`));
  }
  const [first] = facts;
  if (!first.bgVar) {
    await page.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: "dark" }] });
    await open(views[0]);
    const other = await page.run(`(${look})()`);
    if (other.bg !== first.bg) dark = { media: "(prefers-color-scheme: dark)", bg: other.bg, ink: other.ink };
    await page.send("Emulation.setEmulatedMedia", { features: [] });
  }
  // A selector that counts places ("the second section") can hit something else on another page.
  if (facts.length > 1) {
    const counted = facts.flatMap((fact, at) => fact.groups.map(({ selector }) => [selector, at])).filter(([selector]) => /nth-of-type| > /.test(selector));
    for (const [i, url] of views.entries()) if (counted.some(([, at]) => at !== i)) {
      await open(url);
      for (const [selector, at] of counted) if (at !== i && !facts[i].groups.some(group => group.selector === selector) && await page.run(`document.querySelectorAll(${JSON.stringify(selector)}).length`)) strays[selector] = slash(relative(folder, fileURLToPath(url)));
    }
  }
} catch (error) { fail(error.message); } finally { await browser.close(); }

// Decide.
const [first] = facts, notes = [];
const scores = Object.entries(kinds).map(([name, { words }]) => {
  const heading = `${first.title} ${first.description}`, hits = new Set([...first.says.matchAll(words)].map(match => match[0].toLowerCase()));
  let score = hits.size + new Set([...heading.matchAll(words)].map(match => match[0].toLowerCase())).size * 4;
  if (name === "shop" && first.press.some(({ move }) => move.fly)) score += 4;
  if (name === "portfolio" && first.avatar) score += 2;
  return { name, score, hits: [...hits].slice(0, 5) };
}).sort((a, b) => b.score - a.score);
const sure = scores[0].score >= 3 && scores[0].score > scores[1].score;
const kind = args.kind ?? (scores[0].score >= 2 ? scores[0].name : "software"), recipe = kinds[kind];
const mood = args.mood ?? recipe.mood, name = typeof args.name === "string" ? args.name : first.name;
const local = src => {
  // From the site's file, or its address, to a path as seen from site.js.
  if (!/^(file|https?):/.test(src)) return src;
  if (kit.plain && src.startsWith("file:")) return encodeURI(slash(relative(files, fileURLToPath(src.split(/[?#]/)[0]))));
  const url = new URL(src);
  return address && url.origin === new URL(views[0]).origin ? url.pathname + url.search : src;
};
const every = key => facts.flatMap(fact => fact[key]);
const site = {};

if (args.hero || only?.includes("hero")) site.hero = { at: ".wa-hero", shape: args.hero || "spiral" };
if (wants("loader") && !args["no-loader"] && !site.hero && (recipe.loaders.length || args.indicator || only?.includes("loader"))) {
  const show = { name, avatar: first.avatar && local(first.avatar), images: first.images.map(local), logo: first.logo };
  const wished = { indicator: typeof args.indicator === "string" ? args.indicator : undefined, exit: typeof args.exit === "string" ? args.exit : undefined };
  site.loader = chooseLoader(kind, show, wished);
  // Its ending is the longest, so it gets a shorter start: about 4 seconds in all.
  if (site.loader.indicator === "pixels") site.loader.minMs = 900;
}
if (wants("entrances")) {
  const marks = {}, turns = { cards: 0, photos: 0 }, { marks: how } = recipe;
  if (how.h1 && facts.some(fact => fact.h1)) marks.h1 = how.h1;
  if (how.lead) for (const fact of facts) if (fact.lead) marks[fact.lead] ??= how.lead;
  if (how.h2 && facts.some(fact => fact.h2)) marks.h2 = how.h2;
  for (const { sort, selector, numbers } of every("groups")) {
    if (marks[selector] || strays[selector]) continue;
    if (sort === "stats") { if (numbers && how.stats) marks[numbers] = how.stats; }
    else if (sort === "rows") { if (how.rows) marks[selector] = `each ${how.rows}`; }
    else if (how[sort]) marks[selector] = `each ${how[sort][turns[sort]++ % how[sort].length]}`;
  }
  if (how.picture) for (const selector of every("wide")) marks[selector] ??= how.picture;
  if (how.quote && facts.some(fact => fact.quotes)) marks.blockquote = how.quote;
  if (Object.keys(marks).length) site.marks = marks;
}
const presses = wants("presses") ? every("press").filter(({ selector }, i, list) => list.findIndex(other => other.selector === selector) === i) : [];
if (presses.length) site.presses = Object.fromEntries(presses.map(({ selector, move }) => [selector, kind === "tool" && move.rearrange ? { ...move, how: "slide" } : move]));
const count = wants("presses") && facts.map(fact => fact.count).find(Boolean);
if (count) site.counts = count;
if (kit.plain && wants("presses") && recipe.pages && first.pages && pages.length > 1) site.pages = { exit: site.loader?.exit ?? recipe.pages };

const bg = first.bgVar ?? first.bg, ink = first.inkVar ?? first.ink;
const css = makeStyle({ mood, bg, ink, font: first.font, weight: first.weight, corner: first.corner, dark });
const ratio = contrast(first.bg, first.ink);
if (ratio !== null && ratio < 4.5) notes.push(`The text I found (${first.ink} on ${first.bg}) has little contrast. If those aren't the page's text and background, set --wa-bg and --wa-ink at the top of style.css.`);
if (!first.bgVar && !dark) notes.push("The site has no colour variable for its background, so its colours are written into style.css. If it has a theme switch, add the second theme there.");
const foreign = first.library.filter(library => library !== "this kit");
if (foreign.length) notes.push(`${foreign.join(" and ")} already moves things here. Two systems fight over the same elements: take the marks for anything it handles out of site.js, or take it out.`);
if (site.marks && first.library.includes("this kit") && !existsSync(siteFile)) notes.push("Some elements already have data-wa attributes. Those win over site.js.");
for (const [selector, page] of Object.entries(strays)) notes.push(`"${selector}" also matches something else on ${page}, so it was left out. Give that group a class and add it to marks.`);
if (!sure && !args.kind) notes.push(`Not sure this is a ${kind} site. If it isn't, run again with --kind and one of: ${Object.keys(kinds).join(", ")}.`);
if (wants("entrances") && !first.h1 && !first.groups.length) notes.push("Found little on the page. If it needs a login, or builds itself late, open the finished page with --page.");

// Say it.
const word = value => /^[a-zA-Z_$][\w$]*$/.test(value) ? value : JSON.stringify(value);
const write = (value, deep = 1) => Array.isArray(value) ? `[${value.map(item => write(item)).join(", ")}]`
  : value && typeof value === "object" ? deep > 1 || !Object.values(value).some(item => item && typeof item === "object") && Object.keys(value).length < 5 && JSON.stringify(value).length < 110 ? `{ ${Object.entries(value).map(([key, item]) => `${word(key)}: ${write(item, 2)}`).join(", ")} }`
    : `{\n${Object.entries(value).map(([key, item]) => `    ${word(key)}: ${write(item, 2)},`).join("\n")}\n  }`
  : JSON.stringify(value);
const siteCode = `// Everything that moves on this site is chosen here. The other files in this folder are the kit.
// What each line can say: loader, marks, presses, counts, hero, pages. See references/site-file.md in the skill.
window.waSite = {
${Object.entries(site).map(([key, value]) => `  ${key}: ${write(value)},`).join("\n")}
};

// Leave this as it is: it hides what will enter before the page is painted.
waSite.base = document.currentScript.src;
${headCode}(waSite);
`;
const about = { shop: "an online shop", food: "a place to eat", software: "a software product", tool: "a tool or its documentation", reading: "a place to read", event: "music or an event", play: "a game, or for kids", luxury: "a luxury or property site", care: "health, money or education", studio: "a studio or agency", portfolio: "a portfolio" };
console.log(`${name || first.title || "The site"} is ${kit.name}, and looks like ${about[kind]}${args.kind ? " (you said so)" : scores[0].hits.length ? ` ("${scores[0].hits.join('", "')}")` : ""}.`);
console.log(`Character  ${mood}: ${args.mood ? moods[mood].says : recipe.why}`);
console.log(`Colours    ${bg} and ${ink}${dark ? `, in the dark ${dark.bg} and ${dark.ink}` : ""}`);
console.log(`Loader     ${site.loader ? `${site.loader.indicator}, opening with ${site.loader.exit}${site.loader.text ? `, showing "${site.loader.text}"` : ""}` : site.hero ? "none, the hero loads its own pictures" : "none"}`);
for (const [selector, value] of Object.entries(site.marks ?? {})) console.log(`Enters     ${selector}  ${value}`);
for (const { selector, says } of presses) console.log(`Press      ${selector}  ${says}`);
if (site.counts) console.log(`Counts     ${site.counts}  turns when it changes`);
if (site.pages) console.log(`Pages      close and open with ${site.pages.exit}`);
notes.forEach(note => console.log(`Note       ${note}`));

const kept = existsSync(siteFile) && !args.again;
if (!args.write) {
  console.log(`\nNothing is written yet. Run the same line with --write.${kept ? " It will keep the site.js and style.css that are there; add --again to replace them." : ""}`);
} else {
  mkdirSync(files, { recursive: true });
  writeFileSync(join(files, "web-motion.js"), webMotion());
  copyFileSync(here("../assets/kit/motion.css"), join(files, "motion.css"));
  if (!kept) { writeFileSync(siteFile, siteCode); writeFileSync(join(files, "style.css"), css); }
  console.log(`\nWrote ${kit.files}/ ${kept ? "(kept your site.js and style.css; --again replaces them)" : "with site.js, the one file to change"}`);
  const insert = (page, from, more) => {
    const text = readFileSync(page, "utf8"), clean = text.replace(blockAt, ""), line = clean.includes("\r\n") ? "\r\n" : "\n";
    const next = clean.replace(/([ \t]*)<\/head>/i, (end, pad) => `${pad}  ${block(from, more).replace(/\n */g, `${line}${pad}  `)}${line}${end}`);
    if (next !== text) writeFileSync(page, next);
  };
  for (const page of pages) insert(page, `${slash(relative(dirname(page), files))}/`);
  if (pages.length) console.log(`Linked it in the <head> of ${pages.length === 1 ? slash(relative(folder, pages[0])) : `${pages.length} pages`}`);
  if (kit.html) { insert(kit.html, kit.name === "SvelteKit" ? "%sveltekit.assets%/motion/" : kit.from, kit.waits ? " data-wait" : ""); console.log(`Linked it in ${slash(relative(folder, kit.html))}`); }
  if (kit.layout) {
    writeFileSync(component, componentCode);
    let text = readFileSync(kit.layout, "utf8");
    const at = slash(relative(folder, kit.layout)), html = [...text.matchAll(/<html\b[^>]*>/g)], line = text.includes("\r\n") ? "\r\n" : "\n";
    if (text.includes("/motion/site.js")) console.log(`${at} already has it`);
    else if (html.length === 1 && !html[0][0].includes("=>") && !/<head\b/.test(text) && text.split("</body>").length === 2 && /^import .*$/m.test(text)) {
      const [tag] = html[0], calm = tag.includes("suppressHydrationWarning") ? tag : tag.replace(/>$/, " suppressHydrationWarning>");
      text = text.replace(tag, () => `${calm}\n      ${headTags}`).replace(/([ \t]*)<\/body>/, (end, pad) => /^\s+$/.test(pad) ? `${pad}  <Motion />\n${end}` : `${pad}<Motion /></body>`);
      const imports = [...text.matchAll(/^import .*$/gm)].at(-1);
      text = text.slice(0, imports.index + imports[0].trimEnd().length) + `\nimport { Motion } from "./motion";` + text.slice(imports.index + imports[0].trimEnd().length);
      writeFileSync(kit.layout, text.replace(/\r?\n/g, line));
      console.log(`Linked it in ${at}: four lines in <head>, <Motion /> at the end of <body>`);
    } else console.log(`\nDo this by hand in ${at}, as it isn't built the usual way:
  1. import { Motion } from "./motion";
  2. on <html>: suppressHydrationWarning
  3. as the last lines in <head>:
${headTags.split("\n").slice(1, -1).map(tag => tag.replace(/^ {2}/, "")).join("\n")}
  4. as the last thing in <body>: <Motion />`);
  }
  if (!kit.plain && !kit.html && !kit.layout) console.log(`\nTwo things to do by hand, as shown for ${kit.name} in references/frameworks.md:
  1. these lines in <head> on every page:
     ${block(kit.from, kit.waits ? " data-wait" : "").split("\n").slice(1, -1).map(tag => tag.trim()).join("\n     ")}${kit.waits ? "\n  2. start it once the app has mounted" : ""}`);
  else if (kit.name === "SvelteKit") console.log("One thing by hand: start it from src/routes/+layout.svelte, as shown for SvelteKit in references/frameworks.md. Three lines.");
}
if (site.hero && !facts.some(fact => fact.hero)) {
  const safe = value => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
  const markup = html => uses("react") ? html.replaceAll("class=", "className=").replace(/(<img [^>]*")>/g, "$1 />") : html;
  const list = first.cards.length ? first.cards : [{ src: "one.webp", alt: "", to: "" }, { src: "two.webp", alt: "", to: "" }];
  const row = ({ src, alt, to }) => { const image = `<img src="${safe(local(src).replace(/^\.\.\//, ""))}" alt="${safe(alt) || "SAY WHAT IT SHOWS"}">`; return `    <li>${to ? `<a href="${safe(to)}">${image}</a>` : image}</li>`; };
  console.log(`\nLast step, by hand: put this right after the site's header, in place of the section that has the h1 now (there should be one h1 on the page).${first.cards.length < 6 ? ` It needs at least 6 pictures and ${first.cards.length ? `only ${first.cards.length} were` : "none were"} found: add more from the site's own.` : ""}

${markup(`<section class="wa-hero">
  <div class="wa-hero-words">
    <h1>${safe(first.words.h1 || first.title.split(/\s+[|–—·-]\s+/)[0])}</h1>${first.words.p ? `\n    <p>${safe(first.words.p)}</p>` : ""}
  </div>
  <ul class="wa-pictures">
${list.map(row).join("\n")}
  </ul>
</section>`)}`);
}
if (args.write) console.log(`\nNow film it, and look at every picture it makes:\n  node "${slash(here("check.mjs"))}" "${address ?? slash(pages[0])}"`);
