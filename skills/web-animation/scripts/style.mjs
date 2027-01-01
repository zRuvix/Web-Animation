// Style maker.
//   node style.mjs scan <site folder>                  what colours, fonts and motion the site already has
//   node style.mjs moods                               the characters to pick from
//   node style.mjs make --mood springy --bg "var(--bg)" --ink "var(--text)" --out path/style.css
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, extname, join, relative, resolve } from "node:path";
import { fail, readArgs } from "./lib/args.mjs";
import { contrast, makeStyle, moods } from "./lib/make-style.js";

const args = readArgs();
const [command, folder = "."] = args._;

function files(root, found = []) {
  for (const name of readdirSync(root)) {
    if (/^(node_modules|\..+|dist|build|out|coverage|vendor)$/.test(name)) continue;
    const path = join(root, name);
    const info = statSync(path, { throwIfNoEntry: false });
    if (!info) continue;
    if (info.isDirectory()) {
      if (!existsSync(join(path, "SKILL.md"))) files(path, found);
    }
    else if (/\.(css|scss|less|html|vue|svelte|astro)$/.test(name) && info.size < 2e6 && found.length < 400) found.push(path);
  }
  return found;
}

if (command === "scan") {
  const root = resolve(folder);
  const variables = [], fonts = new Set(), timings = new Map();
  for (const path of statSync(root).isDirectory() ? files(root) : [root]) {
    let text = readFileSync(path, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    if (!/^\.(css|scss|less)$/.test(extname(path))) text = [...text.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map(m => m[1]).join("\n");
    for (const [, selector, body] of text.matchAll(/([^{};]+)\{([^{}]*)\}/g)) {
      const colors = [...body.matchAll(/(--[\w-]+)\s*:\s*([^;]+)/g)].filter(([, , value]) => /#[\da-f]{3,8}\b|rgb|hsl|oklch|oklab|light-dark|color-mix|\b(white|black)\b/i.test(value) && !/gradient|shadow|url\(/.test(value) && value.length < 90);
      if (colors.length) variables.push({ where: `${relative(root, path) || path}  ${selector.trim().replace(/\s+/g, " ").slice(0, 80)}`, colors });
    }
    for (const [, value] of text.matchAll(/font-family\s*:\s*([^;}]+)/g)) fonts.add(value.trim());
    for (const [, value] of text.matchAll(/[\s;{]font\s*:\s*[^;{}]*?\d(?:px|rem|em|vw|%|\))(?:\s*\/\s*[\d.]+\w*)?\s+([^;}\d][^;}]*)/g)) fonts.add(value.trim());
    for (const [value] of text.matchAll(/cubic-bezier\([^)]*\)|\b\d*\.?\d+m?s\b/g)) timings.set(value, (timings.get(value) ?? 0) + 1);
  }
  console.log("Colour variables (pass the ones for page background and text to `make` as var(...), so themes keep working):");
  for (const { where, colors } of variables.slice(0, 14)) console.log(`\n${where}\n${colors.slice(0, 24).map(([, name, value]) => `  ${name}: ${value.trim()}`).join("\n")}`);
  if (!variables.length) console.log("  none found: read the page background and text colour from the CSS and pass them as hex");
  console.log(`\nFonts:\n${[...fonts].slice(0, 12).map(f => `  ${f}`).join("\n") || "  none found"}`);
  console.log(`\nMost used timings:\n  ${[...timings].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([v, n]) => `${v} (${n})`).join(", ") || "none"}`);
} else if (command === "moods") {
  for (const [name, { says }] of Object.entries(moods)) console.log(`${name.padEnd(9)} ${says}`);
} else if (command === "make") {
  if (args.mood && !moods[args.mood]) fail(`No mood called "${args.mood}". Pick one of: ${Object.keys(moods).join(", ")}`);
  const options = Object.fromEntries(["mood", "bg", "ink", "line", "soft", "font", "weight", "corner", "bounce", "speed", "steep", "travel", "tilt", "step"].map(key => [key, args[key]]));
  for (const key of ["corner", "bounce", "speed", "steep", "travel", "tilt", "step"]) if (options[key] !== undefined && !Number.isFinite(+options[key])) fail(`--${key} needs a number.`);
  if (args["dark-bg"] && args["dark-ink"]) options.dark = { selector: args["dark-selector"], bg: args["dark-bg"], ink: args["dark-ink"] };
  if (!args.bg || !args.ink) console.warn("No --bg or --ink given, so this is plain black on white. Run `scan` and pass the site's own colours.");
  for (const [bg, ink] of [[options.bg, options.ink], [options.dark?.bg, options.dark?.ink]]) {
    const ratio = contrast(bg, ink);
    if (ratio !== null && ratio < 4.5) console.warn(`Text on background is only ${ratio.toFixed(1)}:1 (${ink} on ${bg}). Below 4.5 is hard to read.`);
  }
  const css = makeStyle(options);
  if (!args.out) console.log(css);
  else {
    mkdirSync(dirname(resolve(args.out)), { recursive: true });
    writeFileSync(args.out, css);
    console.log(`Wrote ${args.out}`);
  }
} else fail("Use: style.mjs scan <folder> | moods | make --mood <name> --bg <colour> --ink <colour> [--font <family>] [--corner 0-.5] [--out file]");
