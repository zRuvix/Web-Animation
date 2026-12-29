---
name: web-animation
description: Adds finished, tested motion to a website with one command, fitted to its own colours and content - loaders and intro screens, moving picture heroes (spiral, ring, orbit, wave, tunnel, fan), scroll entrances (flips, tumbles, split-flap text, rolling numbers), click transitions (add to cart, cards that open into pages, sorting, page changes, theme switches), and artwork like pixel art, dithered photos, patterns and interface sounds. Use it whenever someone wants a loader, preloader, splash or intro animation, a hero with moving images, page or click transitions, something that flies, flips or morphs when pressed, scroll or text animations, counters, "make my site feel alive", "add animations to my portfolio", or motion that matches a brand. Works in plain HTML, React, Next.js, Vue, Svelte and Astro, with no packages to install.
---

# Web Animation

Two commands do the work: **setup** looks at the site in a real browser, decides what should
move, and puts it in. **check** films the result and says how to fix what is wrong. Your part
is to read what they say, look at the pictures, and tell the person.

`SKILL` is this folder. It needs Node 22 or newer, and Chrome, Edge or Chromium.

## 1. Set it up

Plain HTML:

```
node "SKILL/scripts/setup.mjs" <site folder> --write
```

React, Next.js, Vue, Svelte, Astro: start the site's dev server, then

```
node "SKILL/scripts/setup.mjs" <project folder> --page http://localhost:3000 --write
```

It prints each choice and why. It writes one folder, `motion/` (`public/motion/` in a framework),
and links it in the page. Do the steps it prints at the end, if there are any.

Add what the person asked for:

| They want | Add |
|---|---|
| "add animations", "make it feel alive" | nothing |
| only a loader or intro | `--only loader` |
| only things that appear on scroll | `--only entrances` |
| only what happens on a press: cart, sorting, opening, page changes | `--only presses` |
| moving pictures in the hero | `--hero spiral` or `ring`, `orbit`, `wave`, `tunnel`, `fan` |
| a loader with their logo, photo or name | `--indicator draw`, `pixels` or `fill` |
| a certain way to open | `--exit iris` (all of them: `references/loaders.md`) |
| no loader | `--no-loader` |
| slow and grand, bouncy, quiet, exact, retro | `--mood heavy`, `playful`, `calm`, `crisp`, `machine` |
| it got the kind of site wrong | `--kind shop` (`--kinds` lists them) |
| to take it all out | `--undo` |

`site.js` and `style.css` are kept when setup runs again. `--again` decides anew and replaces them.

**Something else?**
- To change one thing later: `motion/site.js` holds every choice, one line each. `references/site-file.md` explains the lines.
- Pixel art, dotted photos, patterns, sounds: `references/assets.md`.
- They want to choose by eye: have them open `studio.html` in this folder. Its Copy buttons give the lines.
- Something nothing here does: `references/new-pieces.md`.

## 2. Film it

Setup prints this line, ready to run:

```
node "SKILL/scripts/check.mjs" <address or html file>
```

It takes about a minute. It films desktop, phone and a visitor who wants less motion, presses
what `site.js` says can be pressed, and measures smoothness. Under each problem is a `Fix:`
line. Do it, and run it again until everything says `ok`.

**Then open every picture it lists and look at each frame.** The report can't see taste: text
over a busy photo, a picture that is cut off, a second in which nothing moves, an ending that
isn't the page as it was. With two themes, film the other one too: `--storage "theme=dark"`.

Never say it works from the text report alone.

## 3. Tell the person

In plain words, and short:
- what moves now, and the character you chose and why
- how long the loader takes, if there is one
- what you filmed, and what you couldn't: a real phone, Safari and Firefox, a slow connection
- that everything is chosen in `motion/site.js`, and the one line to change to make it faster or
  bolder (`--wa-speed` and `--wa-tilt` in `style.css`)

## Rules

- **Motion is borrowed, looks are not.** Someone who likes an animation elsewhere wants how it
  moves. Colours, type, corners and pictures stay the site's own, and so does its layout: when
  the motion is over, the page looks exactly as it did before.
- **Change only `site.js` and `style.css`.** `web-motion.js` and `motion.css` are the kit; setup
  writes over them.
- **One loud thing per page.** A rich loader or a moving hero, then quieter entrances, and one or
  two presses that answer. If everything flips, nothing stands out.
- **No loader where people come back all day** (dashboards, docs, checkouts). Setup leaves it out
  there. If they ask for one anyway, say why it costs them, then do what they decide.
- **One system.** If setup finds GSAP, AOS or Framer Motion, two of them must not move the same
  element: take those elements out of `marks`.
- **Use the site's own pictures and words.** Never a stand-in the person would have to replace.
