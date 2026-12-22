import { prefersLess, readStyle } from "./curves.js";

/**
 * Makes a change (theme, layout, view) and opens the new look as a circle
 * growing out of `origin`, usually the button that was pressed.
 * `change` must update the page before it returns or resolves (React: flushSync).
 */
export function openFrom(origin, change) {
  if (!document.startViewTransition || prefersLess()) return Promise.resolve(change());
  const root = document.documentElement;
  const box = origin.getBoundingClientRect();
  // Phones offset the snapshot by their address bar. A captured marker tells
  // us where the button is in the snapshot itself.
  const marker = document.body.appendChild(document.createElement("i"));
  marker.className = "wa-origin";
  marker.style.left = `${box.left + box.width / 2}px`;
  marker.style.top = `${box.top + box.height / 2}px`;
  root.dataset.waSwitch = "";

  const { glide, speed } = readStyle();
  const transition = document.startViewTransition(change);
  transition.ready.then(() => {
    const place = getComputedStyle(root, "::view-transition-group(wa-origin)").transform;
    const { m41, m42 } = place && place !== "none" ? new DOMMatrix(place) : { m41: box.left + box.width / 2, m42: box.top + box.height / 2 };
    const reach = Math.hypot(Math.max(m41, innerWidth - m41), Math.max(m42, innerHeight * 1.2 - m42));
    root.animate(
      { clipPath: [`circle(0 at ${m41}px ${m42}px)`, `circle(${reach}px at ${m41}px ${m42}px)`] },
      { duration: 640 * speed, easing: glide, pseudoElement: "::view-transition-new(root)" },
    );
  }).catch(() => {}); // A quick second press skips this one; that is expected.
  return transition.finished.finally(() => {
    marker.remove();
    if (!document.querySelector(".wa-origin")) delete root.dataset.waSwitch;
  });
}
