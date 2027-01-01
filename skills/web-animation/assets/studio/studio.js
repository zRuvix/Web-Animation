const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const state = { mood: "springy", bg: "#f3efe6", ink: "#17212b", corner: .25, indicator: "pixels", exit: "tiles", scene: "hills", pattern: "crosses", seed: 3 };
let picture = "", logo = "", source = null;

// Style
const sliders = ["bounce", "speed", "tilt", "corner"];
function paint() {
  $("#style").textContent = makeStyle(state);
  $(".says").textContent = moods[state.mood].says;
  $$(".moods button").forEach(button => button.setAttribute("aria-pressed", button.textContent === state.mood));
  for (const name of sliders) {
    const input = $(`[name="${name}"]`);
    input.value = state[name];
    $("output", input.parentElement).textContent = name === "bounce" ? `${Math.round((springPeak(state.bounce) - 1) * 100)}% over` : (+state[name]).toFixed(2);
  }
  $('[name="bg"]').value = state.bg;
  $('[name="ink"]').value = state.ink;
  const curve = (at, x0) => "M" + Array.from({ length: 47 }, (_, i) => `${(x0 + i * 2).toFixed(1)} ${(90 - at(i / 46) * 64).toFixed(1)}`).join("L");
  $(".curves .spring").setAttribute("d", curve(t => springAt(t, state.bounce), 0));
  $(".curves .glide").setAttribute("d", curve(t => glideAt(t, state.steep), 108));
}
function setMood(mood) {
  const { bounce, speed, steep, travel, tilt, step } = moods[mood];
  Object.assign(state, { mood, bounce, speed, steep, travel, tilt, step });
  paint();
}
for (const mood of Object.keys(moods)) {
  const button = Object.assign(document.createElement("button"), { type: "button", textContent: mood });
  button.onclick = () => { setMood(mood); playAll(); };
  $(".moods").append(button);
}
for (const name of [...sliders, "bg", "ink"]) $(`[name="${name}"]`).oninput = event => { state[name] = event.target.type === "color" ? event.target.value : +event.target.value; paint(); };
const swapColors = () => { [state.bg, state.ink] = [state.ink, state.bg]; paint(); };
$(".swap").onclick = swapColors;
setMood("springy");

// Loader
const labels = {
  indicator: { pixels: "Pixels", counter: "Counter", board: "Station board", draw: "Drawn logo", pile: "Dealt pile", fill: "Filling name", block: "Tipping block", dominoes: "Dominoes", mosaic: "Mosaic", drum: "Word drum" },
  exit: { tiles: "Flipping tiles", blinds: "Blinds", split: "Split", iris: "Iris", fall: "Falling columns", doors: "Doors", peel: "Page peel", dissolve: "Dissolve", steps: "Steps", lift: "Lifted cloth" },
};
for (const [name, options] of Object.entries(labels)) for (const [value, label] of Object.entries(options)) {
  const button = Object.assign(document.createElement("button"), { type: "button", textContent: label });
  button.setAttribute("aria-pressed", state[name] === value);
  button.onclick = () => {
    state[name] = value;
    $$(`[data-name="${name}"] button`).forEach(other => other.setAttribute("aria-pressed", other === button));
  };
  $(`[data-name="${name}"]`).append(button);
}
const readFile = (file, as) => new Promise(resolve => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result);
  reader[as](file);
});
$('[name="picture"]').onchange = async ({ target }) => {
  const [file] = target.files;
  if (!file) return;
  target.nextElementSibling.textContent = file.name;
  picture = await readFile(file, "readAsDataURL");
  logo = file.type === "image/svg+xml" ? await readFile(file, "readAsText") : "";
};
const sampleLogo = '<svg viewBox="0 0 120 120" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"><circle cx="60" cy="60" r="26"/><path d="M18 78C2 98 22 104 52 86S122 24 104 14 62 22 40 42"/><circle cx="92" cy="34" r="6"/></svg>';
function loaderOptions() {
  const text = $('[name="text"]').value.trim() || "Orbit";
  const options = { indicator: state.indicator, exit: state.exit };
  if (!["counter", "dominoes"].includes(state.indicator)) options.text = text;
  if (state.indicator === "draw") { delete options.text; options.svg = logo || sampleLogo; }
  if (picture && ["pixels", "mosaic"].includes(state.indicator)) options.image = picture;
  if (picture && state.indicator === "pile") options.images = [picture];
  const words = $('[name="words"]').value.split(",").map(word => word.trim()).filter(Boolean);
  if (words.length && ["pixels", "drum"].includes(state.indicator)) options.words = words;
  return options;
}
$(".play").onclick = () => {
  const back = scrollY;
  runLoader({ ...loaderOptions(), once: "always", minMs: 1700 }).done.then(() => { scrollTo({ top: back, behavior: "instant" }); $(".play").focus({ preventScroll: true }); });
  playAll(900 * state.speed);
};

// Transitions
function picks(name, list, first = list[0], changed) {
  state[name] = first;
  for (const value of list) {
    const button = Object.assign(document.createElement("button"), { type: "button", textContent: value });
    button.setAttribute("aria-pressed", value === first);
    button.onclick = () => {
      state[name] = value;
      $$(`[data-pick="${name}"] button`).forEach(other => other.setAttribute("aria-pressed", other === button));
      changed?.();
    };
    $(`[data-pick="${name}"]`).append(button);
  }
}

// Heroes, with pictures drawn here in the colours chosen on the left
let stopHero = () => {};
function playHero() {
  stopHero();
  const cards = Array.from({ length: 12 }, (_, i) => {
    const art = scene(scenes[i % scenes.length], { seed: 11 + i * 7, columns: 84, rows: 60 }), size = art.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/);
    const paper = `<rect width="100%" height="100%" fill="${i % 3 === 1 ? state.ink : state.bg}"/>${i % 3 === 1 ? "" : `<rect width="100%" height="100%" fill="${state.ink}" opacity=".12"/>`}`;
    const svg = art.replace(/<svg[^>]*>/, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size[1]} ${size[2]}" width="840" height="600" color="${i % 3 === 1 ? state.bg : state.ink}">${paper}`);
    return `<li><a href="#heroes"><img src="data:image/svg+xml,${encodeURIComponent(svg)}" alt="Drawn picture ${i + 1}"></a></li>`;
  });
  $(".heroBox").innerHTML = `<div class="wa-hero"><div class="wa-hero-words"><h2>Pictures that move together</h2><p>Your headline stays readable.</p></div><ul class="wa-pictures">${cards.join("")}</ul></div>`;
  stopHero = hero($(".heroBox .wa-hero"), { shape: state.shape });
}
$(".heroBox").onclick = event => { if (event.target.closest("a")) event.preventDefault(); };
picks("shape", ["spiral", ...Object.keys(shapes)], "spiral", playHero);
$(".again").onclick = playHero;
playHero();
picks("how", ["flip", "spin", "toss", "slide"]);
picks("open", ["flip", "spin", "grow"]);
picks("kind", ["drop", "stamp", "swing", "rise", "tumble"]);
$(".product").innerHTML = '<svg viewBox="0 0 72 72" fill="currentColor"><path d="M10 14h40v36a10 10 0 0 1-10 10H20a10 10 0 0 1-10-10z"/><path d="M52 22h4a10 10 0 0 1 0 22h-4" fill="none" stroke="currentColor" stroke-width="6"/></svg>';
let bagged = 0;
rollNumber($(".bagCount"));
$(".add").onclick = async () => { await flyTo($(".product"), $(".bag"), { how: state.how }); rollNumber($(".bagCount"), String(++bagged)); };
["hills", "city", "waves"].forEach((kind, i) => {
  const art = scene(kind, { seed: 7 + i * 4, columns: 72, rows: 54 });
  const card = Object.assign(document.createElement("button"), { type: "button", className: "shot", innerHTML: `${art}<span>${kind}</span>` });
  card.onclick = () => {
    $(".sheetArt").innerHTML = art;
    $(".sheet h3").textContent = kind;
    const open = openCard(card, $(".sheet"), { how: state.open });
    $(".closeSheet").onclick = open.close;
  };
  $(".shots").append(card);
});
$(".lists").onclick = event => {
  const row = event.target.closest("li");
  if (row) rearrange([$(".todo"), $(".done")], () => (row.parentElement === $(".todo") ? $(".done") : $(".todo")).append(row), { how: "flip" });
};
$(".tiles").innerHTML = Array.from({ length: 12 }, (_, i) => `<li style="--n:${i % 5}">${i + 1}</li>`).join("");
const sorts = {
  shuffle: tiles => tiles.map(tile => [Math.random(), tile]).sort((a, b) => a[0] - b[0]).map(([, tile]) => tile),
  order: tiles => tiles.sort((a, b) => a.textContent - b.textContent),
  odd: tiles => tiles,
};
$$("[data-sort]").forEach(button => {
  button.onclick = () => rearrange($(".tiles"), () => {
    const { sort } = button.dataset, tiles = $$(".tiles li"), odd = sort === "odd" && !tiles.some(tile => tile.hidden);
    if (sort === "odd") tiles.forEach(tile => { tile.hidden = odd && tile.textContent % 2 === 0; });
    $(".tiles").append(...sorts[sort](tiles));
  }, { how: button.dataset.sort === "shuffle" ? "spin" : "flip" });
});
$(".yearly").onclick = () => flipTo($$(".plans > div"), () => {
  const yearly = $(".yearly").getAttribute("aria-pressed") !== "true";
  $(".yearly").setAttribute("aria-pressed", yearly);
  $$(".plans > div").forEach((plan, i) => {
    plan.classList.toggle("year", yearly);
    $("b", plan).textContent = `$${[9, 29, 79][i] * (yearly ? 10 : 1)}`;
    $("small", plan).textContent = yearly ? "a year" : "a month";
  });
});
$(".menuButton").onclick = event => {
  const open = event.currentTarget.getAttribute("aria-expanded") !== "true";
  event.currentTarget.setAttribute("aria-expanded", open);
  if (open) comeIn($(".menu"), state.kind); else goOut($(".menu"));
};
let noted;
$(".noteButton").onclick = () => {
  comeIn($(".note"), state.kind);
  clearTimeout(noted);
  noted = setTimeout(() => goOut($(".note")), 1700);
};
$(".turn").onclick = () => turnPage(swapColors, { exit: state.exit, text: "Next page" });

// Entrances
const cells = `<i class="cells" data-wa="wave">${Array.from({ length: 84 }, (_, i) => `<i style="--v:${[12, 12, 30, 55, 100][i * 37 % 11 % 5]}"></i>`).join("")}</i>`;
const samples = [
  ["flip", '<i class="face" data-wa="flip"></i>'], ["tumble", '<i class="bar" data-wa="tumble"></i>'], ["deal", '<i class="bar" data-wa="deal"></i>'],
  ["swing", '<i class="bar" data-wa="swing"></i>'], ["stand", '<i class="bar" data-wa="stand"></i>'], ["drop", '<i class="bar" data-wa="drop"></i>'],
  ["stamp", '<i class="face" data-wa="stamp"></i>'], ["open", '<i class="bar" data-wa="open"></i>'], ["unroll", '<i class="bar" data-wa="unroll"></i>'],
  ["slide", '<i class="rows" data-wa-each="slide"><i></i><i></i><i></i></i>', "data-wa-each"], ["rise", '<i class="bar" data-wa="rise"></i>'], ["line", '<i class="rule" data-wa="line"></i>'],
  ["letters", '<b class="say" data-wa="letters">Letter by letter</b>'], ["words", '<b class="say" data-wa="words">One word at a time</b>'], ["flap", '<b class="say" data-wa="flap">Split flap</b>'],
  ["roll", '<b class="say" data-wa="roll">2,480</b>'], ["wave", cells],
];
for (const [kind, markup, attribute = "data-wa"] of samples) {
  const button = Object.assign(document.createElement("button"), { type: "button", className: "sample", innerHTML: `<span>${markup}</span><code>${attribute}="${kind}"</code>` });
  button.onclick = () => replay($("span", button));
  $(".grid").append(button);
}
startReveal(document.body);
function playAll(delay = 0) {
  setTimeout(() => $$(".sample").filter(sample => { const box = sample.getBoundingClientRect(); return box.bottom > 0 && box.top < innerHeight; }).forEach(sample => replay($("span", sample))), delay);
}

// Small touches
rollNumber($(".total"));
$(".number").onclick = () => rollNumber($(".total"), (1000 + Math.floor(Math.random() * 98000)).toLocaleString("en"));
$(".night").onclick = event => openFrom(event.currentTarget, swapColors);
$$('.touches a').forEach(link => { link.onclick = event => event.preventDefault(); });

// Assets
const urlOf = svg => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
function save(name, data, type) {
  const link = Object.assign(document.createElement("a"), { download: name, href: typeof data === "string" && data.startsWith("data:") ? data : URL.createObjectURL(new Blob([data], { type })) });
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
let sceneSvg = "", patternSvg = "", pixelSvg = "", dotted = null;
function drawAssets() {
  sceneSvg = scene(state.scene, { seed: state.seed });
  $(".scene").innerHTML = sceneSvg;
  patternSvg = pattern(state.pattern);
  $(".pattern").style.mask = urlOf(patternSvg);
}
function drawPicture() {
  source ??= textMark("&", { font: "Georgia, serif" });
  pixelSvg = pixelsSvg(pixelate(source, 16), { ink: source instanceof HTMLCanvasElement });
  $(".pixels").innerHTML = pixelSvg;
  dotted = dither(source, { width: 480, cell: 3 });
  $(".dither").style.maskImage = `url(${dotted.toDataURL()})`;
}
for (const [name, list] of [["scene", scenes], ["pattern", patterns]]) for (const value of list) {
  const button = Object.assign(document.createElement("button"), { type: "button", textContent: value });
  button.setAttribute("aria-pressed", state[name] === value);
  button.onclick = () => {
    state[name] = value;
    $$(`[data-pick="${name}"] button`).forEach(other => other.setAttribute("aria-pressed", other === button));
    drawAssets();
  };
  $(`[data-pick="${name}"]`).append(button);
}
$('[name="source"]').onchange = async ({ target }) => {
  const [file] = target.files;
  if (!file) return;
  target.nextElementSibling.textContent = file.name;
  source = new Image();
  source.src = await readFile(file, "readAsDataURL");
  await source.decode();
  drawPicture();
};
const actions = {
  shuffle: () => { state.seed = Math.floor(Math.random() * 9999); drawAssets(); tell(`Seed ${state.seed}`); },
  saveScene: () => save(`${state.scene}-${state.seed}.svg`, sceneSvg, "image/svg+xml"),
  savePattern: () => save(`${state.pattern}.svg`, patternSvg, "image/svg+xml"),
  savePixels: () => save("pixels.svg", pixelSvg, "image/svg+xml"),
  saveDither: () => save("dots.png", dotted.toDataURL()),
};
$$("[data-do]").forEach(button => { button.onclick = actions[button.dataset.do]; });
for (const kind of sounds) {
  const button = Object.assign(document.createElement("button"), { type: "button", textContent: kind, title: "Click to hear it, Shift and click to save it" });
  button.onclick = event => {
    const bytes = sound(kind);
    if (event.shiftKey) return save(`${kind}.wav`, bytes, "audio/wav");
    const link = URL.createObjectURL(new Blob([bytes], { type: "audio/wav" }));
    const audio = new Audio(link);
    audio.onended = () => URL.revokeObjectURL(link);
    audio.play();
  };
  $(".sounds").append(button);
}
const hint = Object.assign(document.createElement("span"), { textContent: "Shift and click saves one." });
$(".sounds").append(hint);
drawAssets();
drawPicture();

// Copying
let told;
function tell(message) {
  $(".told").textContent = message;
  $(".told").dataset.on = "";
  clearTimeout(told);
  told = setTimeout(() => delete $(".told").dataset.on, 1600);
}
$$("[data-copy]").forEach(button => {
  button.onclick = async () => {
    let text = makeStyle(state);
    if (button.dataset.copy === "loader") {
      const options = loaderOptions();
      if (options.image) options.image = "/your-picture.png";
      if (options.images) options.images = ["/one.png", "/two.png", "/three.png"];
      if (options.svg) options.svg = "/your-logo.svg";
      text = `  // in motion/site.js\n  loader: ${JSON.stringify(options).replace(/"(\w+)":/g, " $1: ").replace(/}$/, " }")},\n`;
    }
    if (button.dataset.copy === "hero") text = `  // in motion/site.js, in place of the loader\n  hero: { at: ".wa-hero", shape: "${state.shape}" },\n\n<!-- in the page, in place of its first section -->\n<section class="wa-hero">\n  <div class="wa-hero-words"><h1>Your headline</h1><p>One line under it.</p></div>\n  <ul class="wa-pictures">\n    <li><a href="/work/one"><img src="/one.webp" alt="What it shows"></a></li>\n    <!-- 6 to 14 of them -->\n  </ul>\n</section>\n`;
    try { await navigator.clipboard.writeText(text); tell("Copied"); } catch { tell("The browser blocked copying"); }
  };
});
