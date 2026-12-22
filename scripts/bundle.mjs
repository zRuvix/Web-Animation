// Joins the kit into one plain script for sites without a build step (and builds the studio page).
//   node bundle.mjs --out site/web-motion.js     then: <script src="web-motion.js"></script>, WebMotion.runLoader({...})
//   node bundle.mjs --studio                     rebuilds studio.html
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { Script } from "node:vm";
import { fail, readArgs } from "./lib/args.mjs";

const args = readArgs();
const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const plain = source => source.replace(/^import .*;$/gm, "").replace(/^export /gm, "").trim();
// In order: each one only uses those before it.
const kit = ["curves", "text", "roll", "reveal", "view", "exits", "indicators", "loader", "moves"].map(name => plain(read(`../assets/kit/${name}.js`))).join("\n\n");
// Two files using one name would break the joined script; this catches it here.
const checked = script => { try { new Script(script); return script; } catch (error) { return fail(`The joined script is broken: ${error.message}`); } };
const names = "startReveal, afterNavigation, replay, runLoader, rollNumber, splitText, openFrom, flyTo, rearrange, flipTo, openCard, comeIn, goOut, turnPage, linkPages, readStyle, indicators, exits";

if (args.studio) {
  const page = read("../assets/studio/studio.html");
  const fill = (text, mark, value) => {
    if (!text.includes(mark)) fail(`studio.html has no ${mark}`);
    return text.replace(mark, () => value);
  };
  const script = checked([kit, plain(read("./lib/make-style.js")), plain(read("./lib/make-assets.js")), `{\n${read("../assets/studio/studio.js")}\n}`].join("\n\n"));
  let out = fill(page, "/*MOTION*/", read("../assets/kit/motion.css"));
  out = fill(out, "/*STUDIO*/", read("../assets/studio/studio.css"));
  out = fill(out, "/*SCRIPT*/", script.replace(/<\/script/g, "<\\/script"));
  writeFileSync(new URL("../studio.html", import.meta.url), out);
  console.log(`Built studio.html (${(out.length / 1024).toFixed(0)} KB)`);
} else if (args.out) {
  mkdirSync(dirname(resolve(args.out)), { recursive: true });
  writeFileSync(args.out, checked(`// Built from the web-animation kit. Edit the kit, not this file.\nwindow.WebMotion = (() => {\n${kit}\n\nreturn { ${names} };\n})();\n`));
  console.log(`Wrote ${args.out}`);
} else fail("Use: bundle.mjs --out web-motion.js | --studio");
