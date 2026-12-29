/*
 * What has to run in <head>, before anything is painted: it hides what will enter, and covers the
 * page until the loader takes over. If the rest never arrives, everything shows after 6 seconds.
 */
export const headCode = `(({ loader, hero, marks = {}, pages }) => {
  const root = document.documentElement, get = key => { try { return sessionStorage.getItem(key); } catch { return null; } };
  root.classList.add("wa-js");
  const chosen = Object.entries(marks).map(([selector, kind]) => /^each /.test(kind) ? ":is(" + selector + ") > *" : selector);
  if (chosen.length) document.head.appendChild(document.createElement("style")).textContent = "@media (prefers-reduced-motion: no-preference) { .wa-js :is(" + chosen.join(", ") + "):not([data-wa-on], [data-wa-on] *, .wa-hero *, .wa-skip, .wa-skip *) { opacity: 0 } }";
  const covered = loader && !hero && (loader.once === "always" || !get("wa-seen")) || pages && get("wa-turn") !== null;
  if (covered && !matchMedia("(prefers-reduced-motion: reduce)").matches) root.classList.add("wa-loading");
  setTimeout(() => root.dataset.waReady === undefined && root.classList.remove("wa-js", "wa-loading"), 6000);
})`;

/** The same as one inline script, for pages that have no site.js. `site` is the object \`start\` gets. */
export const headScript = ({ loader, hero, marks, pages }) =>
  `${headCode}(${JSON.stringify({ loader: loader && { once: loader.once }, hero: Boolean(hero), marks, pages: Boolean(pages) }).replaceAll("<", "\\u003c")});`;
