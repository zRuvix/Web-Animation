# Loaders

A loader is two choices: what shows the loading, and how the screen opens. Any pair works.
Setup picks one that suits the site and has the material for it. To choose yourself:

```
node "SKILL/scripts/setup.mjs" <site> --only loader --indicator fill --exit lift --write
```

or change the line in `motion/site.js`: `loader: { indicator: "fill", exit: "lift", text: "Rye" }`.
`studio.html` plays all of them.

## While it loads: `indicator`

| Name | What happens | Give it |
|---|---|---|
| `pixels` | a bar of pixels turns over, tumbles together into a picture, and the picture flips from pixels to the real thing | `image` (avatar, product) or `text` (1 or 2 letters) |
| `counter` | huge digit wheels turn in beats up to 100 | nothing |
| `board` | a station board flicks through letters and settles on the name | `text`, up to 12 characters |
| `draw` | the logo is drawn line by line, fills, then runs back out | `svg`: a file on the same site, or markup |
| `pile` | sheets are dealt onto a pile, one per share of the loading, then knocked square | `images`, 3 to 8, or `text` for plain sheets |
| `fill` | the name fills with ink like a glass, its surface moving, and drains away | `text`, best under 10 characters |
| `block` | a block with the first letter tips over and over to the middle | `text` |
| `dominoes` | a row goes over one by one, then stands up again in a wave | nothing |
| `mosaic` | sixteen tiles turn over in a scattered order until a picture is whole | `image`, or `text` |
| `drum` | words on a turning drum that stops at the name | `words`, and `text` for the last |

## How it opens: `exit`

| Name | What happens | Feels |
|---|---|---|
| `tiles` | the screen turns over tile by tile, corner to corner | playful, pixel |
| `blinds` | upright slats turn edge-on, left to right | architectural, calm |
| `split` | a slanted cut, two halves pull apart | bold, quick |
| `iris` | six blades turn as they open from the middle | photo, film |
| `fall` | columns let go and drop | heavy, funny |
| `doors` | two doors swing away on their outer edges | grand, a place you enter |
| `peel` | a sheet of paper turned from its corner | print, craft, books |
| `dissolve` | blocks blink out in a scattered order | digital, light |
| `steps` | columns leave in turn, one up and the next down | rhythmic, fashion |
| `lift` | the cover is pulled up like cloth, its edge bending | soft, elegant |

Pairs that suit each other: `pixels` + `tiles`, `counter` + `blinds`, `board` + `split`,
`draw` + `iris`, `pile` + `fall`, `fill` + `lift`, `block` + `doors`, `dominoes` + `steps`,
`mosaic` + `dissolve`, `drum` + `peel`.

The openings also work between pages: `pages: { exit: "blinds" }` in `site.js`.

## Options

| Option | Default | Meaning |
|---|---|---|
| `words` | none | short words that change as loading goes on. `{ text, lang }` for other languages |
| `minMs` | 1400 | shortest time on screen before the ending plays |
| `maxMs` | 8000 | opens anyway after this, even on a bad connection |
| `assets` | none | extra files to wait for. Fonts and visible images are counted already |
| `once` | `"session"` | once per visit. `"always"` on every full load |

The page hears `wa:done` on `document` when it is open. From code, `WebMotion.runLoader(options)` takes
the same options plus `content` (what is underneath, `<body>` if left out) and `onDone`, and returns
`{ done, stop }`.

Already handled: a click, Enter or Escape skips ahead; visitors who asked for less motion
never see it; the page underneath can't be tabbed into; a missing file or a blocked script
can't trap anyone; elements on screen start entering exactly as the opening uncovers them.

## How long it takes

`minMs` (or the real loading, if longer), then the ending (about .7s for `counter`, 1.7s
for `pixels`), then the opening (about 1s). All of it scales with `--wa-speed`.

## Write your own

The best loader is one only this site could have. A bakery's bread rises; a record shop's
sleeve slides out. Add it to this folder's `assets/kit/indicators.js`, then run
`setup.mjs <site> --write`, which brings the new kit to the site and keeps its `site.js`:

```js
rise(stage, { style: { ink, spring, glide, steep, speed }, text }) {
  const loaf = element("wa-loaf", stage);      // draw in style colours only
  return {
    set(progress, waiting) { loaf.style.scale = `1 ${.3 + progress * .7}`; },
    async finish() { await wait(400 * speed); },             // the ending; resolves when the screen may open
    leave(delay) { loaf.animate({ opacity: [1, 0] }, { duration: 200 * speed, delay, fill: "forwards" }); },
    // frame(now) is called every frame if you need it, stop() on clean-up
  };
},
```

`leave(delay)` matters most: `delay` is when the opening reaches the middle of the screen,
so the mark must be gone by about then or it will float over the page.

A new opening goes in `assets/kit/exits.js` as `{ ms, delayAt(x, y), draw(ctx, t) }`. `delayAt` says
when each point is uncovered, and the entrances follow it by themselves.

Colours from `style` are `[r, g, b]`: use `mix(bg, ink, .3)` for the shades between.
