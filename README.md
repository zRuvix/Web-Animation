# Web Animation

A Claude skill for website motion: loaders, click transitions, entrances and small artwork, all
fitted to the site's own colours. The code is plain JavaScript and CSS with no packages to
install, so it also works without Claude.

![A pixel loader turning into the page](.github/media/loader.gif)

## See it

Download the repo and open `studio.html`. It needs no server. Pick a character, colours and a
loader, press things, and copy the code you like.

| A card opens into a page | Add to bag |
|---|---|
| ![A card lifts, turns over and opens large](.github/media/card.gif) | ![A mug flips into the bag](.github/media/bag.gif) |

![A task moves to another list, then tiles shuffle and sort](.github/media/lists.gif)

## What is inside

| Part | What you get |
|---|---|
| Loaders | 10 loading screens and 10 ways to open. Any pair works |
| Transitions | add to bag, card to page, sort and filter, between lists, flip to the other side, menus and messages, page changes |
| Entrances | 17 ways for things to arrive as the page scrolls |
| Style maker | one CSS file with the site's colours, speed, bounce and tilt |
| Asset maker | pixel marks, dotted photos, landscapes, patterns and interface sounds |
| Checker | films a page on desktop and phone sizes, and reports errors and things that never appear |

## Use it with Claude Code

Clone it into your skills folder.

macOS and Linux:

```sh
git clone https://github.com/zRuvix/Web-Animation ~/.claude/skills/web-animation
```

Windows PowerShell:

```powershell
git clone https://github.com/zRuvix/Web-Animation "$HOME\.claude\skills\web-animation"
```

Then ask for what you want, for example:

- "Add a loader to my portfolio that shows my photo"
- "When someone adds to the cart, make the product fly into it"
- "Make the project cards open into the project page"

## Use it by hand

Make the script and a style file:

```sh
node scripts/bundle.mjs --out my-site/motion/web-motion.js
node scripts/style.mjs make --mood springy --bg "#f3efe6" --ink "#17212b" --out my-site/motion/style.css
```

Copy `assets/kit/motion.css` next to them and paste `assets/kit/head.html` into your `<head>`. Then:

```html
<link rel="stylesheet" href="motion/style.css">
<link rel="stylesheet" href="motion/motion.css">

<h1 data-wa="letters">Bread worth waking up for</h1>
<div data-wa-each="tumble">…cards…</div>

<script src="motion/web-motion.js"></script>
<script>
  WebMotion.runLoader({ indicator: "fill", exit: "doors", text: "Rye" });

  addButton.onclick = () => WebMotion.flyTo(photo, bag, { how: "flip" });
</script>
```

With React, Next.js, Vue, Svelte or Astro, import the files in `assets/kit/` instead. See
[frameworks](references/frameworks.md).

## Guides

- [Loaders](references/loaders.md)
- [Transitions](references/transitions.md)
- [Entrances](references/entrances.md)
- [Styles](references/styles.md)
- [Assets](references/assets.md)
- [React, Next.js and others](references/frameworks.md)

## Good to know

- Visitors who ask their device for less motion get every change at once, and no loader.
- The scripts need Node 22 or newer. The checker, and turning photos into pixels or dots, also need Chrome, Edge or Chromium.
- It has been tested in Chrome. Safari, Firefox and real phones have not been checked yet.
- `studio.html` is built from `assets/`. After a change there, run `node scripts/bundle.mjs --studio`.

## License

[MIT](LICENSE)
