---
name: web-animation
description: Design, implement or review website motion in HTML, React, Next.js, Vue, Svelte or Astro. Use for loaders, splash screens, animated picture heroes, scroll reveals, kinetic text, rolling counters, cart flights, gallery expansions, list reordering, page transitions and reduced-motion fixes. Supports coding agents, chat assistants and design reviews.
---

# Web Animation

Match the site's colors, content, typography and layout. Choose one main moment, such as a picture hero, then give smaller interactions quick feedback. Keep a useful resting page.

## Choose a workflow

- **Project and terminal** — Inspect the framework, entry point, existing motion and available scripts. If this kit is present, adjust its configuration. Otherwise use the setup workflow below for a site-wide request. For a single effect, prefer the project's existing tools.
- **Code without a shell** — Work from the supplied files. Provide a complete patch or a runnable HTML example when starting from scratch. Use the [browser-native patterns](references/native.md) when the kit is unavailable. Avoid imports from an uninstalled kit.
- **Design or review** — Specify the trigger, target, start and end states, duration, easing, interruption and reduced-motion behavior. In a review, prioritize concrete issues and their fixes. Leave files untouched unless implementation was requested.

Keep UI copy concise. Use optional help for unfamiliar controls. Leave critical instructions, consequences and recovery steps visible. Keep animation explanations in the handoff.

## Set up a project

Resolve `SKILL` below to the folder containing this file. The bundled scripts use Node.js 22+ and Chrome, Edge or Chromium. Set `CHROME_PATH` if detection fails. Run from the project directory and quote paths. When working from a repository checkout, the skill folder is `skills/web-animation`.

```sh
node "SKILL/scripts/setup.mjs" .
node "SKILL/scripts/setup.mjs" . --write
```

The first command previews the changes. For a framework, start the dev server and add `--page http://localhost:3000` to both commands, using the actual address. Read the output and complete any manual integration. See [frameworks](references/frameworks.md).

For an existing installation, change `site.js` and `style.css` in the site's motion folder. Keep generated `web-motion.js` and `motion.css` intact. Setup preserves the two configuration files on repeat runs. Use `--again` only when the user wants them replaced. Use `--undo` only for requested removal after checking for local edits.

| Request | Setup option or reference |
| --- | --- |
| Add motion automatically | Use the defaults. Check the inferred site type with `--kinds` and override with `--kind shop` if needed. |
| Loader, logo or intro | `--only loader`, optionally `--indicator draw`, `pixels` or `fill` and `--exit iris`. See [loaders](references/loaders.md). |
| Quiet, frequent-use view | `--no-loader`. Skip blocking intros on dashboards, documentation, checkout and repeat visits. |
| Moving picture hero | `--hero` with `spiral`, `ring`, `orbit`, `wave`, `tunnel` or `fan`. Use the site's own pictures and check crops. |
| Scroll, text or counters | `--only entrances`. See [entrances](references/entrances.md). |
| Press, sort, cart, detail or page change | `--only presses`. See [transitions](references/transitions.md). |
| Timing and feel | `--mood` with `springy`, `heavy`, `calm`, `crisp`, `playful` or `machine`. See [styles](references/styles.md). |
| Fine adjustments | Read [site configuration](references/site-file.md). Preview combinations in the bundled `studio.html`. |
| Art, patterns or interface sounds | Read [assets](references/assets.md). |
| Custom effects | Read [extensions](references/new-pieces.md). |

## Protect interaction

Commit actions immediately. Keep keyboard focus, links, semantic text and hit areas usable during movement. Retarget on repeated input. Give each transform a single owner, including when GSAP, AOS or a framework library is already present. Leave ordinary content visible without JavaScript. Honor reduced motion on startup and when preferences change.

## Check and report

Run the checker with the page URL or HTML file printed by setup.

```sh
node "SKILL/scripts/check.mjs" ./index.html
```

Inspect the desktop and phone filmstrips. Check reduced motion, clipping, text contrast, blank frames, delayed input, scroll position, quick reversals and final layout. Test alternate themes when present, for example with `--storage "theme=dark"`. Fix issues and rerun relevant checks.

State what moves, which controls adjust it and any loader duration. Report actual checks and untested environments. If browser access is unavailable, provide a short manual test plan. Never claim a visual result from a text report alone.
