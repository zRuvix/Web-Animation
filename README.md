# Web Animation

Add motion to websites with an AI assistant or plain JavaScript and CSS. Preview loaders, image galleries and click transitions offline, then check the results on desktop, phone and reduced-motion layouts.

[![Checks](https://github.com/zRuvix/Web-Animation/actions/workflows/check.yml/badge.svg)](https://github.com/zRuvix/Web-Animation/actions/workflows/check.yml)
[Skill ZIP](https://github.com/zRuvix/Web-Animation/releases/latest/download/Web-Animation.zip) · [Chat guide](https://github.com/zRuvix/Web-Animation/releases/latest/download/Web-Animation.md) · [Offline Studio](https://github.com/zRuvix/Web-Animation/releases/latest/download/studio.html)

## Install

Run this from your project and choose your agents.

```sh
npx skills add zRuvix/Web-Animation --skill web-animation
```

Use `--global` for a user-wide install. Add `--copy` for agents that need real files. To install for several tools at once, run

```sh
npx skills add zRuvix/Web-Animation --skill web-animation --agent codex claude-code cursor github-copilot gemini-cli opencode --copy
```

Try asking your assistant to “Reveal my project cards on scroll, keep the existing hover effect and check reduced motion.”

### Other assistants

- **Chat assistants** — Attach [Web-Animation.md](https://github.com/zRuvix/Web-Animation/releases/latest/download/Web-Animation.md) with your code or screenshots. The guide includes a browser-native example, motion recipes and review instructions. Running the bundled tools requires the ZIP.
- **Manual installation** — Extract [Web-Animation.zip](https://github.com/zRuvix/Web-Animation/releases/latest/download/Web-Animation.zip) into your agent's skills directory. Keep the entire `web-animation/` folder together.
- **Project rules** — Point the agent at [SKILL.md](skills/web-animation/SKILL.md). If you cloned an older version directly into a skills directory, replace that copy with the release folder or reinstall with the command above.

### CodeBuddy

The singular `skill` CLI uses a configurable source. It replaces the project's existing CodeBuddy copy.

```sh
SKILL_BASE_URL=https://raw.githubusercontent.com/zRuvix/Web-Animation/main npx skill skills/web-animation
```

<details>
<summary>PowerShell</summary>

```powershell
$previous = $env:SKILL_BASE_URL
try {
  $env:SKILL_BASE_URL = 'https://raw.githubusercontent.com/zRuvix/Web-Animation/main'
  npx skill skills/web-animation
} finally {
  $env:SKILL_BASE_URL = $previous
}
```

</details>

## Preview the effects

Open `studio.html` offline. Choose a style, try the interactions and copy the settings you like.

![A pixel loader turning into the page](.github/media/loader.gif)

| Expand a card | Add to bag |
| --- | --- |
| ![A card flips open](.github/media/card.gif) | ![A mug flies into the bag](.github/media/bag.gif) |

![A task moves to another list and the tiles rearrange](.github/media/lists.gif)

## Use the CLI

Use Node.js 22 or newer with Chrome, Edge or Chromium. Set `CHROME_PATH` if your browser is installed elsewhere. No npm dependencies are required by the kit.

From a repository checkout or an extracted skill folder, preview the plan, apply it and check the result.

```sh
node scripts/setup.mjs ./my-site
node scripts/setup.mjs ./my-site --write
node scripts/check.mjs ./my-site/index.html
```

For a framework, start its dev server, add `--page http://localhost:3000` to setup and pass that URL to the checker. Use your actual port. Follow the printed integration steps for your framework.

Adjust `site.js` and `style.css` in the generated motion folder. A repeat setup keeps those settings. To remove the integration, save any edits you want to keep and run `node scripts/setup.mjs ./my-site --undo`.

```js
window.waSite = {
  loader: { indicator: "fill", exit: "lift", text: "Rye & Sons" },
  marks: { h1: "letters", ".cards": "each tumble" },
  presses: { ".add": { fly: "img", to: ".bag" }, ".sort": { rearrange: ".cards" } },
  counts: ".bag-count"
};
```

## Reference

| Guide | Contents |
| --- | --- |
| [Configuration](skills/web-animation/references/site-file.md) | Site settings and six picture hero layouts |
| [Loaders](skills/web-animation/references/loaders.md) | Ten indicators and ten exits |
| [Transitions](skills/web-animation/references/transitions.md) | Shopping carts, detail views, sorting, navigation and themes |
| [Entrances](skills/web-animation/references/entrances.md) | Seventeen reveal effects, text and counters |
| [Styles](skills/web-animation/references/styles.md) | Color, speed, bounce and tilt |
| [Assets](skills/web-animation/references/assets.md) | Pixel marks, dithered images, patterns and interface sounds |
| [Frameworks](skills/web-animation/references/frameworks.md) | Mounting, routing and cleanup |
| [Browser-native motion](skills/web-animation/references/native.md) | Standalone effects without the kit |
| [Extensions](skills/web-animation/references/new-pieces.md) | Custom motion |

## Checks and releases

Run `npm test` to verify the package, CLI, offline Studio, chat guide and browser integration. Run `node scripts/guide.mjs > Web-Animation.md` to export the guide. The checker uses browser emulation. Test physical devices, Safari and Firefox separately.

[Changelog](CHANGELOG.md) · [MIT license](LICENSE)
