import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { Script } from "node:vm";

const source = resolve("skills/web-animation");
const read = path => readFileSync(path, "utf8");

function run(file, ...args) {
  const result = spawnSync(process.execPath, [file, ...args], { encoding: "utf8", timeout: 90000 });
  assert.equal(result.status, 0, result.error?.message || result.stderr || result.stdout);
  return result.stdout;
}

function project(t) {
  const dir = mkdtempSync(join(tmpdir(), "web animation "));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  writeFileSync(join(dir, "package.json"), '{"type":"commonjs"}');
  return dir;
}

test("one portable skill with a complete CodeBuddy manifest", () => {
  const { files } = JSON.parse(read(join(source, "manifest.json")));
  const all = readdirSync(source, { recursive: true, withFileTypes: true })
    .filter(entry => entry.isFile())
    .map(entry => join(entry.parentPath, entry.name).slice(source.length + 1).replaceAll("\\", "/"));
  assert.deepEqual(files, all.sort());
  assert.match(read(join(source, "SKILL.md")), /^---\nname: web-animation\ndescription: .+\n---\n/);
  assert.equal(JSON.parse(read("package.json")).version, JSON.parse(read(join(source, "package.json"))).version);
  for (const path of ["README.md", "AGENTS.md", ...files.filter(f => f.endsWith(".md")).map(f => join(source, f))]) {
    for (const [, link] of read(path).matchAll(/\]\(([^)]+)\)/g)) {
      if (!/^(?:https?:|#)/.test(link)) assert.ok(existsSync(resolve(dirname(path), link)), link);
    }
  }
});

test("standalone chat guide includes all topics and usable browser code", () => {
  const md = run("scripts/guide.mjs");
  assert.equal(md, run(join(source, "scripts/guide.mjs")));
  for (const file of readdirSync(join(source, "references"))) {
    assert.ok(md.includes('id="ref-' + file.slice(0, -3) + '"'), file);
  }
  assert.doesNotMatch(md, /\]\((?:references\/)?[\w-]+\.md\)/);
  const snippet = md.match(/```js\n(function revealCards[\s\S]*?)\n```/);
  assert.ok(snippet);
  new Script(snippet[1]);
});

test("repository commands and copied scripts run inside a CommonJS project", t => {
  const root = project(t);
  const copy = join(root, ".agents/skills/web-animation");
  cpSync(source, copy, { recursive: true });
  const cli = name => join(copy, "scripts", name + ".mjs");
  assert.equal(run(cli("setup"), "--kinds"), run("scripts/setup.mjs", "--kinds"));
  assert.equal(run(cli("style"), "moods"), run("scripts/style.mjs", "moods"));
  run("scripts/assets.mjs", "pattern", "dots", "--out", join(root, "tile.svg"));
  assert.match(read(join(root, "tile.svg")), /<svg/);
  run("scripts/bundle.mjs", "--out", join(root, "motion.js"));
  new Script(read(join(root, "motion.js")));
  run(cli("bundle"), "--studio");
  assert.equal(read(join(copy, "studio.html")), read("studio.html"));
});

test("browser setup previews, preserves customizations and undoes its changes", t => {
  const root = project(t);
  const copy = join(root, ".agents/skills/web-animation");
  cpSync(source, copy, { recursive: true });
  const other = join(root, "skills/another");
  mkdirSync(other, { recursive: true });
  writeFileSync(join(other, "SKILL.md"), "# Another skill");
  const html = '<!doctype html>\n<html><head>\n<title>Orchard</title>\n</head>\n<body><h1>Orchard</h1><p>Fresh fruit and flowers from the hills of Assam.</p></body></html>';
  const page = join(root, "index.html");
  writeFileSync(page, html);
  writeFileSync(join(other, "preview.html"), html);
  writeFileSync(join(other, "preview.css"), ":root{--from-demo:#abcdef}");
  assert.doesNotMatch(run("scripts/style.mjs", "scan", root), /from-demo/);
  const setup = (...args) => run(join(copy, "scripts/setup.mjs"), root, ...args);
  assert.match(setup("--no-loader"), /Nothing is written/);
  assert.equal(read(page), html);
  assert.equal(existsSync(join(root, "motion")), false);
  setup("--no-loader", "--write");
  const site = join(root, "motion/site.js");
  assert.ok(existsSync(site));
  const userSite = read(site) + "\n// local customization\n";
  writeFileSync(site, userSite);
  setup("--write");
  assert.equal(read(site), userSite);
  assert.equal(read(page).match(/<!-- web-animation -->/g)?.length, 1);
  assert.equal(read(join(other, "preview.html")), html);
  assert.equal(read(join(copy, "studio.html")), read("studio.html"));
  assert.match(run("scripts/check.mjs", page, "--only", "calm", "--out", join(root, "report")), /calm: ok/);
  setup("--undo");
  assert.equal(read(page), html);
  assert.equal(existsSync(site), false);
});
