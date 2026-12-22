// Asset maker.
//   node assets.mjs scene hills|waves|city|clouds --seed 4 --out banner.svg     [--columns 180 --rows 48 --no-sky]
//   node assets.mjs pattern dots|grid|crosses|steps|grain --out tile.svg        [--size 24]
//   node assets.mjs pixels photo.jpg --side 12 --out mark.svg                    [--ink]
//   node assets.mjs pixels --text "B" --font "Georgia" --side 12 --out mark.svg
//   node assets.mjs dither photo.jpg --width 960 --cell 2 --out photo.png        [--contrast 1.15 --invert]
//   node assets.mjs sound tap|tick|flip|pop|land|whoosh|chime --out tap.wav      [--volume .7]
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, extname, resolve } from "node:path";
import { fail, readArgs } from "./lib/args.mjs";
import { openBrowser } from "./lib/browser.mjs";
import { pattern, patterns, scene, scenes, sound, sounds } from "./lib/make-assets.js";

const args = readArgs();
const [command, what] = args._;
const number = (name, fallback) => {
  const value = args[name] === undefined ? fallback : +args[name];
  return Number.isFinite(value) ? value : fail(`--${name} needs a number.`);
};
const one = (list, value) => list.includes(value) ? value : fail(`Pick one of: ${list.join(", ")}`);
function save(data) {
  if (!args.out) fail("Say where to save it with --out.");
  mkdirSync(dirname(resolve(args.out)), { recursive: true });
  writeFileSync(args.out, data);
  console.log(`Wrote ${args.out} (${(data.length / 1024).toFixed(1)} KB)`);
}

/** Pictures need a real browser to be read and drawn. */
async function draw(code) {
  const types = { ".png": "png", ".jpg": "jpeg", ".jpeg": "jpeg", ".webp": "webp", ".avif": "avif", ".gif": "gif", ".svg": "svg+xml" };
  const type = what && types[extname(what).toLowerCase()];
  if (!args.text && !type) fail("Give a picture (png, jpg, webp, avif, gif, svg) or --text.");
  const source = args.text ? null : `data:image/${type};base64,${readFileSync(what).toString("base64")}`;
  const kit = readFileSync(new URL("./lib/make-assets.js", import.meta.url), "utf8").replace(/^export /gm, "");
  const browser = await openBrowser();
  try {
    const page = await browser.page();
    return await page.run(`(async () => { ${kit}
      const load = async src => { const image = new Image(); image.src = src; await image.decode(); return image; };
      const source = ${source ? `await load(${JSON.stringify(source)})` : `textMark(${JSON.stringify(String(args.text))}, ${JSON.stringify({ font: args.font, weight: args.weight })})`};
      ${code} })()`);
  } finally { await browser.close(); }
}

if (command === "scene") save(scene(one(scenes, what), { seed: number("seed", 1), columns: number("columns", 180), rows: number("rows", 48), sky: !args["no-sky"] }));
else if (command === "pattern") save(pattern(one(patterns, what), { seed: number("seed", 1), size: number("size", 24) }));
else if (command === "sound") save(sound(one(sounds, what), { seed: number("seed", 1), volume: number("volume", .7) }));
else if (command === "pixels") save(await draw(`return pixelsSvg(pixelate(source, ${number("side", 12)}), { ink: ${Boolean(args.ink || args.text)} });`));
else if (command === "dither") {
  const options = { width: number("width", 640), cell: number("cell", 2), contrast: number("contrast", 1.15), invert: Boolean(args.invert) };
  save(Buffer.from(await draw(`return dither(source, ${JSON.stringify(options)}).toDataURL("image/png").split(",")[1];`), "base64"));
} else fail("Use: assets.mjs scene | pattern | pixels | dither | sound. The top of this file shows each one.");
