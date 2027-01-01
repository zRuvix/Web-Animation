// Joins the kit into one plain script for sites without a build step (and builds the studio page).
//   node bundle.mjs --out site/motion/web-motion.js     setup.mjs does this for you
//   node bundle.mjs --studio                            rebuilds studio.html after a change in assets/
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { Script } from "node:vm";
import { fail, readArgs } from "./lib/args.mjs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
// In order: each one only uses those before it.
const order = ["curves", "text", "roll", "reveal", "view", "exits", "indicators", "loader", "moves", "stage", "spiral", "gallery", "head", "start"];
const checked = script => { try { new Script(script); return script; } catch (error) { return fail(`The joined script is broken: ${error.message}`); } };
const exported = source => [...source.matchAll(/^export (?:async )?(?:const|let|function|class) (\w+)/gm)].map(match => match[1]);

/** Every file keeps its own names, as it would as a module. */
const modules = () => order.map(name => {
  const source = read(`../assets/kit/${name}.js`);
  const body = source.replace(/^import (\{[^}]*\}) from "\.\/(\w+)\.js";$/gm, (_, names, from) => {
    if (order.indexOf(from) >= order.indexOf(name)) fail(`${name}.js uses ${from}.js, which comes later in bundle.mjs.`);
    return `const ${names.replace(/ as /g, ": ")} = kit_${from};`;
  }).replace(/^export /gm, "").trim();
  return `const kit_${name} = (() => {\n${body}\nreturn { ${exported(source).join(", ")} };\n})();`;
}).join("\n\n");

/** The whole kit as one script. It starts by itself when the page has a `waSite`. */
export const webMotion = () => checked(`// Built from the web-animation kit. Change site.js, not this file.
window.WebMotion = (() => {
${modules()}

return { ${order.map(name => `...kit_${name}`).join(", ")} };
})();
dispatchEvent(new Event("wa:ready"));
// With data-wait the page's own code calls WebMotion.start(), once its framework has taken over.
if (window.waSite && !document.currentScript?.hasAttribute("data-wait")) {
  const early = !performance.getEntriesByType("navigation")[0]?.domContentLoadedEventStart;
  early && document.readyState !== "complete" ? addEventListener("DOMContentLoaded", () => WebMotion.start(), { once: true }) : WebMotion.start();
}
`);

function studio() {
  const fill = (text, mark, value) => text.includes(mark) ? text.replace(mark, () => value) : fail(`studio.html has no ${mark}`);
  const plain = source => source.replace(/^import .*;$/gm, "").replace(/^export /gm, "").trim();
  const names = order.map(name => `const { ${exported(read(`../assets/kit/${name}.js`)).join(", ")} } = kit_${name};`).join("\n");
  const script = checked([modules(), `{\n${names}\n${plain(read("./lib/make-style.js"))}\n${plain(read("./lib/make-assets.js"))}\n{\n${read("../assets/studio/studio.js")}\n}\n}`].join("\n\n"));
  let out = fill(read("../assets/studio/studio.html"), "/*MOTION*/", read("../assets/kit/motion.css"));
  out = fill(out, "/*STUDIO*/", read("../assets/studio/studio.css"));
  out = fill(out, "/*SCRIPT*/", script.replace(/<\/script/g, "<\\/script"));
  writeFileSync(new URL("../studio.html", import.meta.url), out);
  console.log(`Built studio.html (${(out.length / 1024).toFixed(0)} KB)`);
}

export function build() {
  const args = readArgs();
  if (args.studio) studio();
  else if (typeof args.out === "string") {
    mkdirSync(dirname(resolve(args.out)), { recursive: true });
    writeFileSync(args.out, webMotion());
    console.log(`Wrote ${args.out}`);
  } else fail("Use: bundle.mjs --out web-motion.js | --studio");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) build();
