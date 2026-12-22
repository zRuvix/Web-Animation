---
name: web-animation
description: A working kit for website motion - ready-made loaders and intro screens, click transitions (things that lift, flip over and land in their place, cards that open into pages, add-to-cart, sorting, page changes), entrances (flips, tumbles, split-flap text, rolling numbers and more), hover touches and theme switches, plus a style maker that fits the motion to a site's own colours and character, and an asset maker for pixel art, dithered photos, landscapes, patterns and interface sounds. Use it whenever someone wants a loader, preloader, splash or intro animation, a page that opens or reveals in an interesting way, page or click transitions, something that flies, flips or morphs when pressed, scroll or text animations, counters, "make my site feel alive", "add animations to my portfolio", matching motion for a brand, or small artwork and sounds to go with it. Works in plain HTML, React, Next.js, Vue, Svelte and Astro, with no packages to install.
---

# Web Animation

Real code to copy and tune, so you spend your effort on choosing and fitting, not on
rebuilding a loader from nothing. Three makers share one style file:

| Maker | What it gives | Details |
|---|---|---|
| **Style** | `style.css`: colours, curves, speed and tilt as `--wa-*` values | `references/styles.md` |
| **Animations** | 10 loading screens x 10 ways to open, 8 kinds of click transition, 17 entrances, small touches | `references/loaders.md`, `references/transitions.md`, `references/entrances.md` |
| **Assets** | pixel marks, dotted photos, landscapes, patterns, sounds | `references/assets.md` |

`studio.html` shows all of it live. Offer it to the person when they want to look and
choose for themselves: it opens with a double click, and its Copy buttons give the exact
`style.css` and loader code.

## The rule that matters most

**Motion is borrowed, looks are not.** Someone who likes an animation from another site
wants how it moves. Their own colours, type, corners and pictures stay. So:

- Take every colour from the site, as its own variables (`var(--bg)`), so themes keep working.
- Show something that belongs to this site: its name, its logo, its photos, its product.
  A tick, a progress ring or a globe that means nothing here makes the page feel borrowed.
- Entrances only say where an element comes *from*. It always lands on the design that is
  already there. If the finished page looks different after your work, something is wrong.

## Steps

`SKILL` below is this folder. Run its scripts with Node 22 or newer.

### 1. Look at the site

Read the main page, its CSS and any existing motion, then:

```
node "SKILL/scripts/style.mjs" scan <site folder>
```

Note the background and text variables, the heading font, how round corners are, how
themes are switched, and whether pages change without a reload. If there is already a
loader or scroll library, replace it or extend it. Two systems fight over the same elements.

### 2. Choose, and say why in a sentence

Pick **one character** for the whole site (`style.mjs moods`), **one loader** if one is
wanted, and an entrance for each *kind* of thing. Match the motion to what the thing is:
a photo turns over, a banner stands up, a list row folds down, a number rolls. Neighbouring
sections should not all use the same one, and `rise` everywhere is what every template does.

Then look at what people **press**: a card, "add to bag", a filter, a price switch, a menu, a
link. One or two of those deserve a transition (`references/transitions.md` says which suits
what), because it shows where the thing went. A page with entrances and no answer to a press
still feels like a poster.

Keep the show in one place. If the loader is rich, the page can be quieter.

A loader earns its place on a portfolio, a launch, a shop front or a heavy page. On a
dashboard, docs or checkout, people come back many times a day and it is only a delay.
Say so, and offer entrances alone.

### 3. Make the style

```
node "SKILL/scripts/style.mjs" make --mood springy --bg "var(--bg)" --ink "var(--text)" --corner .25 --out <site>/motion/style.css
```

### 4. Add the kit

Copy `SKILL/assets/kit/` into the site as `motion/` (keep a `style.css` you made there).
Copy it, never link to the skill folder: the site has to work without it.

- **With a bundler** (React, Next, Vue, Svelte, Astro): import the modules. Read
  `references/frameworks.md` first, as server rendering and page changes need care.
- **Plain HTML**: `node "SKILL/scripts/bundle.mjs" --out <site>/motion/web-motion.js`
  makes one script with everything under `WebMotion`.

Then put the snippet from `head.html` in `<head>`, load `style.css` and `motion.css`, mark
elements and start:

```html
<h1 data-wa="letters">Bread worth waking up for</h1>
<div data-wa-each="tumble">…cards…</div>
<script src="motion/web-motion.js"></script>
<script>WebMotion.runLoader({ indicator: "board", exit: "split", text: "Rye & Sons" });</script>
```

Without a loader, call `WebMotion.startReveal()` instead and drop the marked line in the snippet.

For things people press, call the transition around the site's own change:

```js
addButton.onclick = async () => { await flyTo(photo, bag); updateBag(); };
filter.onchange = () => rearrange(grid, () => applyFilter());
```

Delete kit files the site doesn't use, if nothing imports them.

### 5. Make it theirs

The kit is a start. Change a loader so it fits this site: other words, its own pictures,
its own logo drawn line by line. If nothing fits, write a new indicator or opening:
`references/loaders.md` has the shape and it is about 30 lines. When artwork is missing,
make it with `references/assets.md` instead of leaving a grey box.

### 6. Film it and look

Motion can't be judged from code, and a single screenshot shows a single moment.

```
node "SKILL/scripts/check.mjs" <address or html file> --out <folder outside the site> --scroll "#work"
```

It films desktop and phone in a real browser, plus a visitor who asked for less motion, and
reports errors, elements that never appeared, sideways scrolling and a loader that never
opens. `--click ".card"` presses something and films what follows. **Open the pictures it makes and look at every frame**: is anything cut off, empty,
unreadable, or in a colour that isn't the site's? Fix and film again. For a site with two
themes run it for each (`--storage "theme=light"`).

Don't tell the person it works from the text report alone.

## What goes wrong

- **Nothing shows up.** `startReveal` or `runLoader` never ran, or ran before the elements existed.
- **Everything replays on each page change**, which looks like a reload. Call `afterNavigation()`.
- **It is too slow.** People meet the loader every visit. Keep the whole thing under about 4
  seconds and shorten `minMs` before cutting the motion itself.
- **Progress that lies.** The kit never shows more than has really loaded. Keep it that way.
- **An element has its own `transform`.** Entrances animate from a transform to whatever it
  has, so this works, but a hover transition on the same element can fight it. Put `data-wa` on a wrapper.
- **Text that updates by itself.** `letters`, `words` and `flap` cut text into pieces. Use
  them on fixed text, and `rollNumber()` for numbers that change.

- **A list flips but nothing travels.** The list was built again instead of moved. Keep the same
  elements; in React use steady keys and `flushSync`.

## When you finish

Tell the person, in plain words: the character and loader you chose and why, what moves
and how, how long the loader takes, what you filmed and what you couldn't check (a real
phone, a slow connection), and the one or two numbers to change if they want it faster or bolder.
