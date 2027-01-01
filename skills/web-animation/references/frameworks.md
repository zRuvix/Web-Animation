# React, Next.js and others

```
node "SKILL/scripts/setup.mjs" <project> --page http://localhost:3000 --write
```

with the dev server running. The files go to `public/motion/` (`static/motion/` in SvelteKit), so no
bundler touches them, and nothing is imported into the site's components. The site's own code stays
as it is: presses, sorting and numbers are noticed from outside.

| Project | What setup does | Left for you | Tried |
|---|---|---|---|
| Vite, Parcel with React, Vue or Svelte | everything, in `index.html` | nothing | React |
| Next.js, App Router | `app/motion.tsx`, and `<Motion />` and four lines in `app/layout.tsx` | nothing, or the lines it prints if your layout is unusual | yes |
| Next.js, `pages` folder | the files | the lines in `pages/_document`, the start in `pages/_app` | no |
| SvelteKit | the files, and the lines in `src/app.html` | the start in `src/routes/+layout.svelte` | no |
| Nuxt, Astro, Remix and others | the files | the lines and the start, below | no |

"No" means written from how those frameworks work, not yet run on one. Film it with extra care, and
tell the person.

## Why there is a "start"

Frameworks that render on the server first send plain HTML and take it over a moment later. If
something changes the page before that, they report a hydration error or throw the page away. So
the script has `data-wait` and does nothing until the app calls it from an effect:

```js
export function startMotion() {
  let stop;
  const begin = () => { stop = window.WebMotion?.start(); };
  if (window.WebMotion) begin();
  else addEventListener("wa:ready", begin, { once: true }); // the script may come later than the app
  return () => { removeEventListener("wa:ready", begin); stop?.(); };
}
```

- **Next.js, App Router**: setup writes this as the `Motion` component. Keep it in the root layout. A
  layout stays when the page changes, so the loader can't run twice.
- **Next.js, `pages`**: `useEffect(startMotion, [])` in `pages/_app`.
- **SvelteKit**: `onMount(startMotion)` in `src/routes/+layout.svelte`.
- **Nuxt**: `plugins/motion.client.ts` with
  `export default defineNuxtPlugin(app => { app.hook("app:mounted", () => { startMotion(); }); })`.
- **Remix, React Router**: `useEffect(startMotion, [])` in the root component.
- **Astro**: no start needed; it isn't taken over. Leave `data-wait` out. With `<ClientRouter />`, which
  swaps the whole `<body>`, keep `data-wait` and run it for each page:
  `document.addEventListener("astro:page-load", () => { const stop = startMotion(); document.addEventListener("astro:before-swap", stop, { once: true }); });`

## The lines in `<head>`

```html
<script src="/motion/site.js"></script>
<link rel="stylesheet" href="/motion/style.css">
<link rel="stylesheet" href="/motion/motion.css">
<script defer src="/motion/web-motion.js" data-wait></script>
```

`site.js` comes first and without `defer`: it hides what will enter before the first paint. In React,
write `data-wait=""` and put `suppressHydrationWarning` on `<html>`, as `site.js` adds a class to it.
In Astro add `is:inline` to both scripts. In Nuxt they go into `app.head` in `nuxt.config`. If the site is served
from a folder (`basePath`, `base`), put that in front of `/motion/`.

## What works by itself

- **Changing pages** with the router: what comes is simply there, and nothing replays. Fetched lists and
  late widgets enter as they arrive.
- **Lists React builds**: `rearrange` finds each item again by its key-like attributes, link, picture or text
  ([site-file.md](site-file.md)). Give items a steady `key` (an id, never the index).
- **`counts`** never touches the text React writes.

## What needs care

- **`letters`, `words` and `flap` cut text into pieces.** Fine for fixed text. On text the app changes,
  take another entrance, or the app and the kit edit the same nodes.
- **`pages`** is for sites of separate HTML files. With a router use `turnPage`, and resolve when the new
  page is there. `push` in Next.js returns at once, so wait for the path:

```tsx
const arrived = useRef<(() => void) | null>(null);
useEffect(() => { arrived.current?.(); arrived.current = null; }, [usePathname()]);

const go = (href: string, name: string) => window.WebMotion.turnPage(
  () => new Promise<void>(resolve => { arrived.current = resolve; router.push(href); setTimeout(resolve, 4000); }),
  { exit: "blinds", text: name },
);
```

- **Calling a transition yourself** (`WebMotion.rearrange`, `flipTo`, `openFrom`): the change has to be on the page
  when the function returns, so wrap it: `rearrange(list, () => flushSync(() => setSort("price")))`.
- **A strict content policy** (CSP) must allow scripts and styles from the site itself.
- Speed on a dev server says little. Measure the built site: `check.mjs <address> --only pace`.
