# Changelog

## 2.1.0 (2027-01-02)

Install Web Animation with `npx skills add zRuvix/Web-Animation --skill web-animation`.

- **Web-Animation.zip** includes the complete agent skill, scripts, references and offline Studio.
- **Web-Animation.md** works as a chat attachment with browser-native patterns and kit recipes.
- **studio.html** opens directly in a browser for offline previews.

The original repository CLI commands still work. For a manual installation, use the ZIP's `web-animation/` directory. The installable files now live in `skills/web-animation/` in the repository.

Setup and style scans skip agent directories and nested skill packages. Browser tests cover preview, write, repeated setup, reduced motion and removal.

## 2.0.0 (2026-12-29)

Adding motion to a site is now two commands: one looks at the site and sets it up, one films the
result and says how to fix what is wrong.

### Added

- **Setup in one command** (`scripts/setup.mjs`). It opens the site in a real browser, works out what
  kind of site it is, and picks the loader, entrances and press animations from the site's own
  colours, name and pictures. Works on plain HTML, Vite and Next.js. `--undo` takes it all out again.
- **One file for every choice**, `motion/site.js`. The site's own code stays as it is: adding to a bag,
  sorting, monthly or yearly prices, dialogs and theme switches are noticed from outside.
- **Six heroes with moving pictures**: spiral, ring, orbit, wave, tunnel and fan. Loading is built in,
  and they answer to dragging, the wheel and the keyboard. You can also describe a shape of your own.
- **Counters** that turn whenever the site changes the number.
- **Heroes in the studio**, and copy buttons that give the lines for `site.js`.
- **New guides**: every line of `site.js`, how to build something new, and `AGENTS.md` for other agents.

### Changed

- `SKILL.md` is a short path now: set it up, film it, tell the person.
- **The checker** films on a clock of its own, so a slow computer no longer spoils the pictures. It presses
  what `site.js` names, measures smoothness, and prints a fix under each problem.
- Loaders also wait for pictures that a script adds a moment later.
- Gradient text and very long headings get an entrance that suits them, instead of being cut into letters.
- In frameworks the kit goes into `public/motion/` and is no longer imported into components.

### Fixed

- The `fill` loader stood still for over a second once the name was full, and ran faster on 144 Hz screens.
- Lists that are built again after sorting or filtering now travel, instead of vanishing and coming back.
- Cards that React puts in a new order no longer replay their entrance.
- Things thrown into a bag at the top of the page stay on the screen.
- Things that enter from the side no longer make the page wider for a moment.
- The scripts no longer crash when a `package.json` further up says `"type": "commonjs"`.
- The checker's browser signed itself in and loaded extensions, which could freeze a test. It starts clean now.

### Removed

- `assets/kit/head.html`. `site.js` does its job.

### Moving from 1.0.0

Sites that have the old kit keep working, as they have their own copy. To move one, take out its old
motion folder, the snippet in `<head>` and the calls to `runLoader` or `startReveal`, then run setup.

### Not tested yet

Safari, Firefox, real phones, Nuxt, SvelteKit, Astro and Remix.

## 1.0.0 (2026-12-22)

First version: 10 loading screens with 10 ways to open, click transitions, 17 entrances, the style
maker, the asset maker, the checker and the studio.
