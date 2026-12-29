# When nothing here fits

Take the smallest step that does it:

| Wanted | Do |
|---|---|
| another way for things to enter | a few lines of CSS: "Add your own" in [entrances.md](entrances.md) |
| another loading screen or opening | about 30 lines in the kit: "Write your own" in [loaders.md](loaders.md) |
| moving pictures in another shape | a shape in `site.js`, below |
| anything else: a slideshow, a scene, a picture that reacts | a piece on `runStage`, below |

A loader or opening goes into this folder's `assets/kit/`, and setup carries it to the site
(`setup.mjs <site> --write`). Shapes and pieces belong to the site and go into its `motion/`.

## A shape of your own

A shape says how large a picture is and where it stands. Loading, the pile, opening, dragging,
the wheel, the keyboard, themes and less motion are done for you. In `site.js`:

```js
// A big wheel rising behind the bottom edge, with the headline inside it.
const wheel = {
  words: "bottom",                                              // or "top", "middle"
  size: (width, height) => Math.min(width * .3, height * .3),   // px, how wide a picture is
  along: ({ width, height }) => 2 * Math.PI * Math.max(width * .4, height * .5), // px, the way they travel
  place(u, { along, height }) {                                 // u: where on that way, -.5 to .5, 0 is the front
    const angle = u * 2 * Math.PI, radius = along / 2 / Math.PI;
    return { x: Math.sin(angle) * radius, y: height * .4 - Math.cos(angle) * radius, lean: angle * 180 / Math.PI };
  },
};
window.waSite = { hero: { shape: wheel }, marks: { h2: "words" } };
```

`place` returns `x`, `y`, `z` in px from the middle, `turn`, `tilt` and `lean` in degrees (upright,
level and forward axis), `size`, `show` from 0 to 1, and `layer`, what lies on top. Leave out what
isn't needed. The third argument is the picture's number.

- At `u` = -.5 and .5 a picture jumps from one end to the other. Have it off the screen there, at
  `show: 0`, or in the same place on both ends, as here.
- Keep the headline free: nothing in front of it, or only faint and behind it.
- Below 700 px wide nothing fits beside the headline. Give phones other numbers.

## A piece of your own

`runStage` is the clock, honest loading, sizes, colours that follow the theme, pointer, wheel,
keyboard, less motion, pausing off the screen and cleaning up. A piece only draws. This one is
whole: a slideshow whose pictures change in upright strips. Save it as `motion/strips.js` and link
it after `web-motion.js`, with `<script defer src="motion/strips.js"></script>`.

```js
const { openPicture, picturesOf, runStage, silk } = WebMotion;
const host = document.querySelector(".wa-hero"), pictures = picturesOf(host);
const canvas = document.createElement("canvas"), pen = canvas.getContext("2d");
canvas.className = "wa-hero-canvas";
host.prepend(canvas);
host.dataset.waDrawn = "";      // the list stays for the keyboard and screen readers, out of sight
host.dataset.waWords = "top";

const stop = runStage(host, {
  total: pictures.length,
  make(stage) {
    const here = [], strips = 14, stay = 3200, change = 1500;
    let from = -1, to = 0, passed = 0, open = false, box;

    function resize() {
      const { width, height } = stage, sharp = Math.min(2, devicePixelRatio || 1);
      canvas.width = Math.round(width * sharp);
      canvas.height = Math.round(height * sharp);
      const wide = Math.min(width * .86, height * .9), tall = Math.min(wide * 1.2, height * .52);
      box = { sharp, wide, tall, x: (width - wide) / 2, y: height * .94 - tall };
    }
    /** One strip of a picture, cut to fill the box, moved down by `down` of its height. */
    function strip(picture, index, down) {
      const { wide, tall, x, y } = box, share = Math.min(picture.width / wide, picture.height / tall), one = wide / strips;
      const left = (picture.width - wide * share) / 2, top = (picture.height - tall * share) / 2;
      pen.drawImage(picture, left + index * one * share, top, one * share, tall * share, x + index * one, y + down * tall, one + .5, tall);
    }
    const next = () => { if (passed >= change) { from = to; to = (to + 1) % here.length; passed = 0; } };

    resize();
    return {
      resize,
      load: index => openPicture(pictures[index].image.src, 1600),
      add(picture, index) { picture.index = index; here.push(picture); canvas.dataset.waSet = ""; }, // as they come
      frame(ms) {
        if (!here.length) return;
        passed = stage.calm ? change : passed + ms;
        if (stage.whole && passed >= change) { open = true; stage.show(); }
        if (open && !stage.calm && here.length > 1 && passed > change + stay) { passed = change; next(); }
        pen.setTransform(box.sharp, 0, 0, box.sharp, 0, 0);
        pen.clearRect(0, 0, stage.width, stage.height);
        pen.save();
        pen.beginPath();
        pen.roundRect(box.x, box.y, box.wide, box.tall, 14);
        pen.clip();
        for (let index = 0; index < strips; index++) {
          const go = silk((passed / change - index / strips * .5) * 2), way = index % 2 ? 1 : -1;
          if (go < 1 && from >= 0) strip(here[from], index, -way * go);
          if (go > 0) strip(here[to], index, way * (1 - go));
        }
        pen.restore();
      },
      get open() { return open; },
      press: next,
      focus(index) {
        const wanted = here.findIndex(picture => picture.index === index);
        if (wanted >= 0 && wanted !== to) { from = to; to = wanted; passed = 0; }
      },
      drop() { canvas.remove(); },
    };
  },
});
```

In a framework, put this in a function, call it where `WebMotion.start()` is called, and call the
`stop` it returns on clean-up. The other parts of `runStage` are listed in `assets/kit/stage.js`,
and the longest example is `assets/kit/spiral.js`, which draws with WebGL.

## What makes it smooth

These cost the most time to find out:

- **No step in speed.** The eye catches a sudden start or stop long before a dropped frame. Where
  one phase hands over to the next, both must have the same speed. Ease big moves with `silk`, and
  let things that follow a finger use `follow`, never a fixed share per frame.
- **Move by time, not by frame.** Screens run at 60, 120 or 144. When a phase ends in the middle of
  a frame, give the rest of that frame to the next one.
- **Slow is smooth.** Large pictures that move more than about 40 px a frame at 60 Hz look like they
  jump. Make the way shorter or the time longer before changing the easing.
- **Progress is real.** Show what has loaded, never a timer. The end waits for the last picture or
  `maxWaitMs`.
- **One upload a frame.** Handing a large picture to the graphics chip takes most of a frame.
  `runStage` gives you one at a time; do the work in `add`, already sized by `openPicture`.
- **Ask nothing in a frame.** No `getBoundingClientRect`, no `getComputedStyle`, no
  `gl.getParameter`: each one makes the page stop and wait. Ask in `resize` and remember it.
- **Only `transform` and `opacity`** for HTML elements. Never `filter`, `width` or `top` while moving.
- **Order with `z-index`, not `preserve-3d`.** With it, pictures cut through each other and clicks
  go to the wrong one.
- **`overflow: clip` around it, not `hidden`.** A focused link scrolls a `hidden` box sideways.
- **Less motion** is a finished picture, not an empty space: `stage.calm`.

## Then film it

`check.mjs` as always, and look at the frames in the middle of the change, not only at its end.
In a browser window that is hidden or behind others, the browser slows everything down: measure
smoothness with `check.mjs --only pace`, never there.
