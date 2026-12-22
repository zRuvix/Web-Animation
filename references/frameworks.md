# React, Next.js and others

The kit works on the page after it renders. Three things need care: server rendering, page
changes inside the site, and text the framework updates.

## Next.js (App Router)

Copy the kit to `components/motion/`. In `app/layout.tsx`, put `suppressHydrationWarning` on
`<html>` (the snippet adds a class before React starts) and the script from `head.html` in
`<head>`:

```tsx
<html lang="en" suppressHydrationWarning>
  <head><script dangerouslySetInnerHTML={{ __html: headScript }} /></head>
  <body><Motion>{children}</Motion></body>
</html>
```

Import `style.css` and `motion.css` after the site's own CSS. The wrapper:

```tsx
"use client";
import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { runLoader } from "./motion/loader";
import { afterNavigation } from "./motion/reveal";

export function Motion({ children }: { children: ReactNode }) {
  const content = useRef<HTMLDivElement>(null);
  const path = usePathname();
  const first = useRef(path);

  useEffect(() => {
    const loader = runLoader({ indicator: "pixels", exit: "tiles", image: "/me.webp", content: content.current! });
    return () => loader.stop();
  }, []);

  // Before the browser paints the new page, so nothing flickers or replays.
  useLayoutEffect(() => {
    if (path !== first.current) afterNavigation();
  }, [path]);

  return <div ref={content}>{children}</div>;
}
```

Put `Motion` in the layout, not in a page: a layout stays when the page changes, so the
loader can't run twice and anything floating stays where it is. Without a loader, use
`startReveal(content.current)` in the effect and return what it gives you.

Check the installed Next version's own docs before writing, as its rules change.

## Text and numbers in React

`letters`, `words`, `flap` and `roll` replace the text inside the element. That is fine for
fixed text. For text that changes, React and the kit would both edit the same nodes, so use
another entrance on it, or for numbers:

```tsx
export function Rolling({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const text = value.toLocaleString("en");
  const [html] = useState({ __html: text }); // React writes it once and then leaves it alone
  useEffect(() => { rollNumber(ref.current!, text); }, [text]);
  return <span ref={ref} dangerouslySetInnerHTML={html} />;
}
```

`openFrom` needs the change to be on the page when it returns: `openFrom(button, () => flushSync(() => setTheme(next)))`.

## Transitions in React

`rearrange`, `flipTo` and `turnPage` compare the page before and after your change, so the
change has to be on the page when the function returns. React waits by default; `flushSync`
makes it do it now:

```tsx
import { flushSync } from "react-dom";

rearrange(list.current!, () => flushSync(() => setSort("price")));
flipTo(plans.current!.children, () => flushSync(() => setYearly(true)));
```

Give list items a steady `key` (an id, never the index), or React fills the old elements with
new text instead of moving them. An item that moves to a *different* list is made again by
React, so it turns up there instead of travelling; keep both lists in one grid if it must travel.

`openCard` moves nothing in the page: render the `<dialog>` always, set its content with
`flushSync` first, then call it.

With a router whose `push` returns at once (Next.js), wait for the new path before opening:

```tsx
const arrived = useRef<(() => void) | null>(null);
useEffect(() => { arrived.current?.(); arrived.current = null; }, [path]);

const go = (href: string, name: string) => turnPage(
  () => new Promise<void>(resolve => { arrived.current = resolve; router.push(href); setTimeout(resolve, 4000); }),
  { exit: "blinds", text: name },
);
```

`turnPage` already tells the entrances to stay put behind the cover.

## Others

- **Vue / Nuxt**: `onMounted` and `onUnmounted` in the root layout; `afterNavigation()` in `router.afterEach`, skipping the first.
- **Svelte / SvelteKit**: `onMount` in `+layout.svelte` and return the stop function; `afterNavigation()` inside `onNavigate`.
- **Astro**: a `<script>` in the layout. With the client router, call `afterNavigation()` on `astro:before-swap` and `startReveal()` on `astro:page-load`.
- **Plain HTML, many pages**: every page is a full load. `once: "session"` keeps the loader to the first, and entrances play on each.

New content is picked up by itself in all of them: fetched lists and late widgets enter as they arrive.
