# Web Animation

For work on a website, use [the skill](skills/web-animation/SKILL.md). Resolve bundled paths from `skills/web-animation/`. Use the browser-native patterns for code-only requests.

## Maintaining the kit

- Keep the installable files in `skills/web-animation/` and the root commands working. Update the file list in `manifest.json` when adding or removing files.
- The source is `skills/web-animation/assets/kit/`. Modules may only import earlier entries in the bundler's order. Keep the kit in plain JavaScript and CSS with no package dependencies.
- After changing assets, run `node scripts/bundle.mjs --studio` from the repository root to rebuild both copies of Studio. Never edit the generated HTML by hand.
- Run `npm test`. Try setup on a real test page, run the checker and inspect the filmstrips.
