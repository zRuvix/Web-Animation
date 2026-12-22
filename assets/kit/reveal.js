import { prefersLess, readStyle } from "./curves.js";
import { rollNumber } from "./roll.js";
import { splitText } from "./text.js";

const perLetter = { letters: "letters", flap: "letters", words: "words" };

/** Call when the visitor changes page inside the site. From then on new content is simply there: entrances on every page read as a reload. */
export const afterNavigation = () => { document.documentElement.dataset.waNavigated = ""; };

/**
 * Plays `[data-wa]` entrances as elements scroll into view.
 * `data-wa-each="kind"` on a parent gives every child that entrance.
 * With `delayAt` (ms from now until a viewport point is uncovered), what is
 * already on screen before `until` follows the loader's opening.
 * With `instant` everything is simply there.
 *
 * @param {HTMLElement} [root]
 * @param {{ delayAt?: (x: number, y: number) => number, until?: number, instant?: boolean }} [options]
 */
export function startReveal(root = document.body, { delayAt, until = 0, instant = false } = {}) {
  document.documentElement.dataset.waReady = "";
  document.documentElement.classList.remove("wa-loading");
  instant ||= prefersLess();
  const { step } = readStyle();
  let batchAt = 0;
  let batch = 0;

  const show = (element, delay) => {
    element.style.setProperty("--wa-delay", `${Math.max(0, Math.round(delay))}ms`);
    element.dataset.waOn = "";
    element.dispatchEvent(new CustomEvent("wa:shown", { detail: { delay } }));
  };

  const io = new IntersectionObserver(entries => {
    const now = performance.now();
    if (now - batchAt > 160) batch = 0;
    batchAt = now;
    entries
      .filter(entry => entry.isIntersecting)
      .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top || a.boundingClientRect.left - b.boundingClientRect.left)
      .forEach(({ target, boundingClientRect: box }) => {
        io.unobserve(target);
        show(target, delayAt && now < until
          ? delayAt(Math.min(box.right, box.left + 40), box.top + Math.min(box.height / 2, 24)) + step
          : batch++ * step);
      });
  }, { rootMargin: "0px 0px -6% 0px" });

  function prepare(element) {
    const kind = element.dataset.wa;
    if (perLetter[kind]) splitText(element, perLetter[kind]);
    if (kind === "roll") rollNumber(element);
    if (kind === "wave") {
      const cells = [...element.children];
      const boxes = cells.map(cell => [cell.offsetLeft, cell.offsetTop]);
      const reach = Math.max(1, ...boxes.map(([x, y]) => x + y * .3));
      cells.forEach((cell, i) => cell.style.setProperty("--at", ((boxes[i][0] + boxes[i][1] * .3) / reach).toFixed(3)));
    }
  }

  function add(element) {
    if (element.dataset.waOn !== undefined) return;
    if (instant || document.documentElement.dataset.waNavigated !== undefined) {
      element.dataset.waInstant = "";
      if (element.dataset.wa === "roll") rollNumber(element);
      return show(element, 0);
    }
    prepare(element);
    io.observe(element);
  }

  function spread(parent) {
    [...parent.children].forEach((child, index) => {
      child.dataset.wa ??= parent.dataset.waEach;
      child.style.setProperty("--wa-side", index % 2 ? 1 : -1);
    });
    parent.dataset.waSpread = "";
  }

  function watch(node) {
    if (node.parentElement?.matches("[data-wa-each]")) spread(node.parentElement);
    if (node.matches?.("[data-wa-each]")) spread(node);
    node.querySelectorAll("[data-wa-each]").forEach(spread);
    if (node.matches?.("[data-wa]")) add(node);
    node.querySelectorAll("[data-wa]").forEach(add);
  }
  watch(root);

  // Content that arrives later (fetched lists, live widgets) enters too.
  const mutations = new MutationObserver(records => {
    for (const { addedNodes } of records) for (const node of addedNodes) {
      if (node instanceof Element && node.isConnected && !node.closest(".wa-letter, .wa-wheel, .wa-roll")) watch(node);
    }
  });
  mutations.observe(root, { childList: true, subtree: true });

  return () => {
    io.disconnect();
    mutations.disconnect();
  };
}

/** Plays an element's entrance again, for demos and state changes. */
export function replay(element) {
  const targets = element.matches("[data-wa]") ? [element] : [...element.querySelectorAll("[data-wa]")];
  targets.forEach(target => { delete target.dataset.waOn; delete target.dataset.waInstant; });
  void element.offsetWidth;
  const { step } = readStyle();
  targets.forEach((target, index) => {
    target.style.setProperty("--wa-delay", `${index * step}ms`);
    target.dataset.waOn = "";
  });
}
