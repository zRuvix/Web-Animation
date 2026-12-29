# Web Animation

A skill for coding agents that gives a website finished motion: loaders, moving picture heroes,
click transitions and entrances, fitted to the site's own colours and content. One command looks at
the site and sets it up, one films the result and says how to fix what is wrong.

The code is plain JavaScript and CSS with no packages to install, so it works by hand too.

![A pixel loader turning into the page](.github/media/loader.gif)

## See it

Download the repo and open `studio.html`. It needs no server. Pick a character, colours and a
loader, press things, and copy the lines you like.

| A card opens into a page | Add to bag |
|---|---|
| ![A card lifts, turns over and opens large](.github/media/card.gif) | ![A mug flips into the bag](.github/media/bag.gif) |

![A task moves to another list, then tiles shuffle and sort](.github/media/lists.gif)

## Use it with an agent

Clone it into your skills folder. For Claude Code on macOS and Linux:

```sh
git clone https://github.com/zRuvix/Web-Animation ~/.claude/skills/web-animation
```

Windows PowerShell:

```powershell
git clone https://github.com/zRuvix/Web-Animation "$HOME\.claude\skills\web-animation"
```

Any other agent: tell it to read `SKILL.md` in this folder. Then ask for what you want:

- "Add animations to my site"
- "Add a loader to my portfolio that shows my photo"
- "Make the hero a ring of my project pictures"
- "When someone adds to the cart, make the product fly into it"

## Use it by hand

```sh
node scripts/setup.mjs my-site            # says what it would do
node scripts/setup.mjs my-site --write    # does it
node scripts/check.mjs my-site/index.html # films it and checks it
node scripts/setup.mjs my-site --undo     # takes it out again
```

With React, Next.js, Vue, Svelte or Astro, start the dev server and add
`--page http://localhost:3000`. Every choice then sits in one file, `motion/site.js`:

```js
window.waSite = {
  loader:  { indicator: "fill", exit: "lift", text: "Rye & Sons" },
  marks:   { h1: "letters", ".cards": "each tumble" },
  presses: { ".add": { fly: "img", to: ".bag" }, ".sort": { rearrange: ".cards" } },
  counts:  ".bag-count",
};
```

## What is inside

| Part | What you get |
|---|---|
| Loaders | 10 loading screens and 10 ways to open. Any pair works |
| Heroes | your pictures in a spiral, ring, orbit, wave, tunnel or fan, with loading built in |
| Transitions | add to bag, card to page, sort and filter, between lists, flip to the other side, page changes, themes |
| Entrances | 17 ways for things to arrive as the page scrolls |
| Style maker | one CSS file with the site's colours, speed, bounce and tilt |
| Asset maker | pixel marks, dotted photos, landscapes, patterns and interface sounds |
| Checker | films desktop, phone and less motion, presses things, measures smoothness, and says how to fix problems |

## Guides

- [site.js, line by line](references/site-file.md)
- [Loaders](references/loaders.md)
- [Transitions](references/transitions.md)
- [Entrances](references/entrances.md)
- [Styles](references/styles.md)
- [Assets](references/assets.md)
- [React, Next.js and others](references/frameworks.md)
- [Making something new](references/new-pieces.md)

## Good to know

- Visitors who ask their device for less motion get every change at once, and no loader.
- The scripts need Node 22 or newer, and Chrome, Edge or Chromium.
- Tested in Edge, which draws like Chrome, on plain HTML, Vite with React, and Next.js. Safari, Firefox, real phones and other
  frameworks have not been checked yet.
- What changed between versions is in the [changelog](CHANGELOG.md).
- `studio.html` is built from `assets/`. After a change there, run `node scripts/bundle.mjs --studio`.

## License

[MIT](LICENSE)
