// Letters of these scripts join or stack, so cutting them apart breaks the word.
const joined = /[\u0590-\u08ff\u0900-\u109f\u1780-\u17ff]/;

const make = (className, text) => {
  const element = document.createElement("span");
  if (className) element.className = className;
  if (text) element.textContent = text;
  return element;
};

/** `text` as animated spans. Words never break across lines in the middle. */
export function letters(text, by = "letters", start = 0) {
  const fragment = document.createDocumentFragment();
  let index = start;
  text.split(/(\s+)/).forEach(part => {
    if (!part) return;
    if (/^\s+$/.test(part)) return fragment.append(" ");
    const whole = by === "words" || joined.test(part);
    const word = make("wa-word");
    for (const piece of whole ? [part] : part.match(/\P{M}\p{M}*/gu) ?? [part]) {
      const letter = make("wa-letter", piece);
      letter.style.setProperty("--i", index++);
      word.append(letter);
    }
    fragment.append(word);
  });
  return { fragment, count: index };
}

/** Splits an element's text in place. Links stay whole, as cutting them up loses their underline. Screen readers get the plain text, and it is on the page only once wherever that is possible. */
export function splitText(element, by = "letters") {
  if (element.dataset.waSplit !== undefined) return;
  element.dataset.waSplit = "";
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) if (walker.currentNode.data.trim()) nodes.push(walker.currentNode);
  // Headings, links and buttons may carry a label. Whole words read fine as they are.
  // Anything else cut into letters needs a hidden plain copy.
  const labelled = element.matches("h1, h2, h3, h4, h5, h6, a, button");
  if (labelled && by === "letters" && !element.hasAttribute("aria-label")) element.setAttribute("aria-label", element.textContent.trim().replace(/\s+/g, " "));
  const copy = by === "letters" && !labelled;
  let start = 0;
  for (const node of nodes) {
    const whole = node.parentElement.closest("a, button, code, u, s, ins, del, mark");
    if (whole && whole !== element && element.contains(whole)) {
      if (!whole.classList.contains("wa-whole")) whole.style.setProperty("--i", start);
      whole.classList.add("wa-whole");
      start += by === "words" ? node.data.trim().split(/\s+/).length : node.data.trim().length;
      continue;
    }
    const { fragment, count } = letters(node.data, by, start);
    start = count;
    const shown = make();
    shown.append(fragment);
    if (copy) {
      shown.setAttribute("aria-hidden", "true");
      node.before(make("wa-sr", node.data));
    }
    node.replaceWith(shown);
  }
}
