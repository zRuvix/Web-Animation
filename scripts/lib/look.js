/**
 * Runs inside the page and says what is there: colours, type, corners, the name, pictures, the
 * groups of things that could enter, and the things people press. It changes nothing.
 */
export function look() {
  const style = element => getComputedStyle(element), root = document.documentElement, all = (selector, from = document) => [...from.querySelectorAll(selector)];
  const pen = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true });
  const rgba = color => { pen.clearRect(0, 0, 1, 1); pen.fillStyle = "#000"; pen.fillStyle = color; pen.fillRect(0, 0, 1, 1); return [...pen.getImageData(0, 0, 1, 1).data]; };
  const hex = parts => "#" + parts.slice(0, 3).map(v => v.toString(16).padStart(2, "0")).join("");
  const boxOf = element => element.getBoundingClientRect();
  const seen = element => { const box = boxOf(element), css = style(element); return box.width > 1 && box.height > 1 && css.visibility !== "hidden" && !element.closest("[hidden], dialog:not([open]), template, noscript"); };
  const text = element => (element.innerText ?? element.textContent ?? "").trim().replace(/\s+/g, " ");
  const most = list => { const counts = new Map(); list.forEach(([value, weight = 1]) => counts.set(value, (counts.get(value) ?? 0) + weight)); return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0]; };
  const fail = [];

  // Colours, as people see them, and then the site's own variable for each.
  const paperAt = element => { for (let node = element; node; node = node.parentElement) { const color = rgba(style(node).backgroundColor); if (color[3] > 200) return hex(color); } return "#ffffff"; };
  const spots = [];
  for (const x of [.04, .5, .96]) for (const y of [.12, .5, .9]) { const hit = document.elementFromPoint(innerWidth * x, innerHeight * y); if (hit && !hit.closest("img, video, canvas, svg, button")) spots.push([paperAt(hit)]); }
  spots.push([paperAt(document.body), 2.5]);
  const bg = most(spots);
  const words = all("h1, h2, h3, p, li, td, dd, a").filter(element => seen(element) && element.textContent.trim() && paperAt(element) === bg).slice(0, 150);
  const ink = most([...words.filter(element => /^H\d$/.test(element.tagName)).map(element => [hex(rgba(style(element).color)), 60]), ...words.map(element => [hex(rgba(style(element).color)), Math.min(60, element.textContent.trim().length)])]) ?? hex(rgba(style(document.body).color));

  const names = new Set();
  const read = rules => { for (const rule of rules) { if (rule.style) for (const name of rule.style) if (name.startsWith("--") && !/^--(wa|tw)-/.test(name)) names.add(name); try { if (rule.cssRules) read(rule.cssRules); } catch { /* another site's file */ } } };
  for (const sheet of document.styleSheets) try { read(sheet.cssRules); } catch { /* another site's file */ }
  const probe = root.appendChild(document.createElement("i"));
  probe.style.cssText = "position:absolute;transition:none";
  const looksLikeColour = value => /^(#|rgb|hsl|okl|lab|lch|color|light-dark|var\(|[a-z]+$)/i.test(value) || /^[\d.]+(deg)?[ ,]+[\d.]+%[ ,]+[\d.]+%$/.test(value);
  const variables = [];
  for (const name of names) {
    const value = style(root).getPropertyValue(name).trim();
    if (!value || value.length > 90 || !looksLikeColour(value)) continue;
    for (const form of [`var(${name})`, `hsl(var(${name}))`, `rgb(var(${name}))`, `oklch(var(${name}))`]) {
      if (form.startsWith("var") ? !CSS.supports("color", value) && !/^var|light-dark/.test(value) : CSS.supports("color", value) || !CSS.supports("color", form.replace(/var\(.*?\)/, value))) continue;
      probe.style.color = "rgba(1, 2, 3, .004)";
      const none = style(probe).color;
      probe.style.color = form;
      const got = rgba(style(probe).color);
      if (style(probe).color !== none && got[3] > 250) variables.push([form, hex(got)]);
      break;
    }
  }
  const variable = (colour, good, bad) => {
    const same = variables.filter(([, value]) => value === colour).map(([form]) => form);
    const score = form => (good.test(form) ? 4 : 0) - (bad.test(form) ? 3 : 0) - form.length * .02;
    return same.sort((a, b) => score(b) - score(a))[0];
  };
  const bgVar = variable(bg, /--(color-)?(bg|background|paper|surface|canvas|page|base)\b/i, /text|ink|foreground|fg|card|button|accent|primary|border|popover/i);
  const inkVar = variable(ink, /--(color-)?(ink|text|fg|foreground|type|content|body)\b/i, /bg|background|card|button|accent|primary|border|popover|muted/i);

  // Type
  const title = all("h1, h2").find(seen);
  const font = title && style(title).fontFamily, weight = title && style(title).fontWeight;
  let fontVar;
  if (font) for (const name of names) { const value = style(root).getPropertyValue(name).trim(); if (value && /font|type|display|head|serif|sans/i.test(name)) { probe.style.fontFamily = "x-none"; probe.style.fontFamily = `var(${name})`; if (style(probe).fontFamily === font) { fontVar = `var(${name})`; break; } } }
  probe.remove();

  // Corners of the larger things
  const radii = all("img, video, article, li, a, div, button").filter(element => { const box = boxOf(element); return seen(element) && box.width > 60 && box.height > 34 && (element.matches("img, video") || rgba(style(element).backgroundColor)[3] > 20 || parseFloat(style(element).borderTopWidth) > 0); }).slice(0, 200)
    .map(element => [Math.min(parseFloat(style(element).borderTopLeftRadius) || 0, 24), element.matches("button") ? 1 : 2]);
  const corner = Math.min(.5, Math.round((most(radii) ?? 8) / 40 * 20) / 20);

  // The name
  const home = all("header a, nav a, [class*=logo], [class*=brand]").find(element => seen(element) && (element.matches("[class*=logo], [class*=brand]") || /^(\/|\.\/|index\.html|#|#top)?$/.test(element.getAttribute("href") ?? "x")));
  const parts = document.title.split(/\s+[|–—·:-]\s+/).map(part => part.trim()).filter(Boolean);
  const label = home && text(home);
  const name = (document.querySelector('meta[property="og:site_name"]')?.content || (label && label.length < 24 && !/^(home|menu)$/i.test(label) ? label : "") || parts.filter(part => part.length < 24 && !/^(home|welcome|about)$/i.test(part)).sort((a, b) => a.length - b.length)[0] || "").replace(/[.®™]+$/, "").trim();

  // Pictures. An optimiser's address leads back to the file.
  const file = image => { const src = image.currentSrc || image.src; try { const own = new URL(src).searchParams.get("url"); return own ? new URL(own, location.href).href : src; } catch { return src; } };
  const pictures = all("img").filter(image => image.naturalWidth > 60 && seen(image) && !/\.svg([?#]|$)/i.test(image.src));
  const avatar = pictures.find(image => { const box = boxOf(image), css = style(image), square = Math.abs(box.width - box.height) < 4; return /avatar|portrait|profile|headshot|\bme\b/i.test(`${image.alt} ${image.className} ${image.src.split("/").pop()}`) || square && box.top < innerHeight && box.width < 420 && parseFloat(css.borderTopLeftRadius) >= box.width / 2 - 1; });
  const logo = home?.querySelector("svg") ?? home?.closest("a")?.querySelector("svg");
  const drawn = logo && logo.querySelector("path, circle, line, polyline, rect, ellipse") && logo.outerHTML.length < 5000 && !logo.querySelector("image, text, use") ? logo.outerHTML.replace(/ (class|style|width|height|aria-[\w-]+|role|focusable)="[^"]*"/g, "").replace(/\s+/g, " ") : undefined;

  // A short selector that still means something to a person.
  const solid = name => /^[a-zA-Z][\w-]*$/.test(name) && !/^wa-/.test(name) && !/[_-]{2}|\d{3,}|^(css|sc|jsx?)-|^(flex|grid|block|hidden|relative|absolute|sticky|container|w|h|m[trblxy]?|p[trblxy]?|gap|text|font|bg|border|rounded|items|justify|space|max|min|leading|tracking|col|row|z|top|left|right|bottom|inset|overflow|opacity|shadow|transition|duration|ease|cursor|select|inline|isolate|mx|my|antialiased|size|shrink|grow|basis|order|self|place|object|aspect|columns|ring|outline|from|to|via|uppercase|lowercase|capitalize|truncate|underline|italic)(-|$)/.test(name);
  const only = (selector, element) => { try { const found = all(selector); return found.length === 1 && found[0] === element; } catch { return false; } };
  function path(element) {
    if (element === document.body) return "body";
    if (element.id && /^[a-zA-Z][\w-]*$/.test(element.id) && !/^(radix|react|headlessui|:)/.test(element.id)) return `#${element.id}`;
    const named = [...element.classList].filter(solid);
    for (const name of named) if (only(`.${name}`, element)) return `.${name}`;
    const tag = element.tagName.toLowerCase();
    // The only paragraph here may be one of many on the next page.
    if (/^(h1|main|header|footer|aside|table|blockquote)$/.test(tag) && only(tag, element)) return tag;
    const parent = element.parentElement;
    if (!parent) return tag;
    const around = path(parent);
    for (const name of named) if (only(`${around} .${name}`, element)) return `${around} .${name}`;
    if (only(`${around} > ${tag}`, element)) return `${around} > ${tag}`;
    return `${around} > ${tag}:nth-of-type(${[...parent.children].filter(child => child.tagName === element.tagName).indexOf(element) + 1})`;
  }

  // Things that must be left alone: they stand still on the screen, or already move.
  const pinned = element => ["fixed", "sticky"].includes(style(element).position) || all("*", element).slice(0, 300).some(child => ["fixed", "sticky"].includes(style(child).position));
  const moving = element => element.getAnimations({ subtree: true }).some(animation => animation.effect?.getTiming().iterations === Infinity);
  const numeric = element => { const value = text(element); return value.length < 12 && /^[^\d\w]{0,3}\d[\d.,]*\s?[^\s\d]{0,3}$/.test(value); };

  // Groups: three or more alike, side by side or in rows.
  const groups = [], taken = new Set();
  const within = element => { for (let node = element.parentElement; node; node = node.parentElement) if (taken.has(node)) return true; return false; };
  for (const parent of all("main *, section, section *, body > *, body > div *").filter((element, i, list) => list.indexOf(element) === i)) {
    if (parent.closest("header, nav, footer, form, svg, .wa-hero, .wa-skip, [role=tablist], [role=menu], dialog, [aria-hidden=true]") && !parent.closest("main")) continue;
    if (parent.closest("nav, form, svg, footer, .wa-hero, .wa-skip, [role=tablist], [role=menu], dialog, [aria-hidden=true]") || within(parent)) continue;
    const children = [...parent.children].filter(seen);
    if (children.length < 3) continue;
    const like = most(children.map(child => [child.tagName + "." + [...child.classList].slice(0, 2).join(".")])), alike = children.filter(child => child.tagName + "." + [...child.classList].slice(0, 2).join(".") === like);
    if (alike.length < 3 || alike.length < children.length * .7) continue;
    if (/^(H\d|P|BR|SPAN|A|BUTTON|OPTION|SCRIPT|SECTION)\./.test(like) && !alike[0].querySelector("img, h2, h3, h4")) continue;
    const first = boxOf(alike[0]);
    if (first.height > innerHeight * .75 || first.height < 24 || first.width < 40 || style(alike[0]).display === "inline" || pinned(parent) || moving(parent)) continue;
    const columns = alike.filter(child => Math.abs(boxOf(child).top - first.top) < 4).length;
    const big = alike.filter(child => [...child.querySelectorAll("*"), child].some(numeric) && text(child).length < 60).length > alike.length * .6;
    const photo = alike.filter(child => { const image = child.matches("img, figure, picture") ? child : child.querySelector("img, video, canvas"); return image && boxOf(image).height > boxOf(child).height * .8; }).length > alike.length * .6;
    const sort = big && !alike[0].querySelector("img, button, a, h2, h3, h4") ? "stats" : photo ? "photos" : columns === 1 && first.height < 170 ? "rows" : "cards";
    taken.add(parent);
    const numbers = sort === "stats" ? alike.map(child => [child, ...child.querySelectorAll("*")].filter(numeric).at(-1)).filter(Boolean) : [];
    const shared = numbers.length && [...numbers[0].classList].find(name => solid(name) && all(`.${name}`).length === numbers.length);
    const inside = numbers.length && alike[0] !== numbers[0] && [...alike[0].children].indexOf(numbers[0]);
    groups.push({ sort, selector: path(parent), count: alike.length, columns, top: Math.round(first.top + scrollY), says: text(alike[0]).slice(0, 40), pictures: alike.map(child => child.matches("img") ? child : child.querySelector("img")).filter(image => image?.naturalWidth > 60).map(file),
      numbers: !numbers.length ? undefined : shared ? `.${shared}` : inside === 0 || inside > 0 ? `${path(parent)} > * > :nth-child(${inside + 1})` : `${path(parent)} > *` });
  }

  // Single things
  const free = element => seen(element) && !taken.has(element) && !within(element) && !element.closest("header, nav, footer, dialog, .wa-hero, .wa-skip") || seen(element) && element.closest("main header, section header") && !within(element) && !element.closest("nav, dialog, .wa-hero, .wa-skip");
  const heads = all("h1").filter(free), seconds = all("h2").filter(free);
  const lead = heads[0] && all("p").find(element => free(element) && heads[0].compareDocumentPosition(element) & 4 && Math.abs(boxOf(element).top - boxOf(heads[0]).bottom) < 160);
  const wide = all("img, video, picture, figure").filter(element => free(element) && !element.parentElement.closest("figure, picture") && boxOf(element).width > innerWidth * .42 && boxOf(element).height > 160 && boxOf(element).height < innerHeight * 1.2 && style(element).position !== "absolute" && !pinned(element)).slice(0, 4);
  const quotes = all("blockquote").filter(element => free(element) && text(element).length < 300);

  // Things people press
  const press = [], buttons = all("button, a, [role=button], input[type=button], input[type=submit]").filter(seen), says = element => `${text(element)} ${element.getAttribute("aria-label") ?? ""} ${element.title ?? ""} ${element.value ?? ""}`.trim();
  const family = list => { // one selector for all of them
    const [first] = list, tag = first.tagName.toLowerCase();
    if (list.length === 1) return path(first);
    for (const name of [...first.classList].filter(solid)) if (list.every(element => element.classList.contains(name)) && all(`.${name}`).length === list.length) return `.${name}`;
    let around = first.parentElement;
    while (around && !list.every(element => around.contains(element))) around = around.parentElement;
    const selector = `${path(around)} ${tag}`;
    return all(selector).length === list.length ? selector : null;
  };
  const adds = buttons.filter(element => /\b(add to (bag|cart|basket|order)|buy now)\b|^\s*(add|\+)\s*$/i.test(says(element)));
  const bag = all("header *, nav *").filter(element => seen(element) && /\b(bag|cart|basket)\b/i.test(`${element.className?.baseVal ?? element.className} ${element.id} ${element.getAttribute("aria-label") ?? ""} ${element.getAttribute("href") ?? ""} ${element.children.length ? "" : text(element)}`)).filter((element, i, list) => !list.some(other => other !== element && other.contains(element)))[0];
  if (adds.length && bag) {
    const thing = nearest => { for (let node = nearest.parentElement; node && node !== document.body; node = node.parentElement) { const found = node.querySelector("img, picture, canvas, svg:not(button svg):not(a svg)"); if (found) return found.tagName.toLowerCase(); } return null; };
    const selector = family(adds), what = thing(adds[0]);
    if (selector && what) press.push({ selector, move: { fly: what, to: path(bag), how: "flip" }, says: `"${says(adds[0]).slice(0, 24)}" sends the picture into the bag` });
  }
  const countOf = bag && all("*", bag).concat(bag).find(element => !element.children.length && /^\(?\d+\)?$/.test(text(element)));
  const grid = groups.filter(({ sort }) => sort === "cards" || sort === "photos");
  const sorters = all("select, [class*=filter] button, [class*=filter] a, [class*=filter] input, [class*=sort] button, [class*=sort] a, [data-filter], [data-sort], [role=tab]").filter(element => seen(element) && !element.closest("footer, header nav"));
  if (sorters.length) {
    const near = grid.map(group => [group, document.querySelector(group.selector)]).find(([, element]) => { const from = boxOf(sorters[0]), to = boxOf(element); return to.top - from.bottom > -40 && to.top - from.bottom < 420; });
    const kind = sorters.filter(element => element.tagName === sorters[0].tagName), selector = near && family(kind);
    if (selector) press.push({ selector, move: { rearrange: near[0].selector, how: "flip" }, says: "sorting and filtering: everything turns over into its new place" });
  }
  const yearly = all("button, label, input[type=checkbox], input[type=radio], [role=switch]").filter(element => (seen(element) || element.matches("input")) && /\b(yearly|annual(ly)?|monthly)\b/i.test(`${says(element)} ${element.closest("label")?.innerText ?? ""} ${element.name ?? ""} ${element.value ?? ""}`) && !element.querySelector("input, button"));
  const prices = all("[class*=price], [class*=amount], [data-price]").filter(element => seen(element) && /\d/.test(text(element)) && text(element).length < 30);
  if (yearly.length && prices.length > 1) {
    const top = prices.filter(element => !prices.some(other => other !== element && other.contains(element))), selector = family(yearly.filter(element => element.tagName === yearly[0].tagName));
    // A price alone is too small to notice, so its whole card turns over.
    const plans = groups.find(group => { const cards = [...document.querySelector(group.selector).children]; return cards.filter(card => top.some(price => card.contains(price))).length > 1; });
    const target = plans ? `${plans.selector} > *` : family(top);
    if (selector && target) press.push({ selector, move: { flip: target }, says: `monthly or yearly: the ${plans ? "plans" : "prices"} turn over` });
  }
  const theme = buttons.find(element => /theme|dark mode|light mode|\b(dark|light)\b/i.test(`${says(element)} ${element.className} ${element.id}`) && says(element).length < 40);
  if (theme) press.push({ selector: path(theme), move: { theme: true }, says: "the new theme opens as a circle from the button" });

  // Pages, and whatever moves here already
  const links = new Set(all("a[href]").filter(link => { try { const to = new URL(link.href); return to.origin === location.origin && to.protocol !== "mailto:" && to.pathname !== location.pathname && !link.hasAttribute("download"); } catch { return false; } }).map(link => new URL(link.href).pathname));
  const library = Object.entries({ GSAP: window.gsap, AOS: window.AOS || document.querySelector("[data-aos]"), Lenis: window.Lenis || root.classList.contains("lenis"), "Locomotive Scroll": document.querySelector("[data-scroll-container]"), "Framer Motion": document.querySelector("[data-framer-name], [data-projection-id]"), Barba: window.barba, "this kit": document.querySelector("[data-wa], [data-wa-each]") || window.WebMotion }).filter(([, found]) => found).map(([name]) => name);
  const description = document.querySelector('meta[name="description"]')?.content ?? "";
  return {
    title: document.title, name, description, says: `${document.title}. ${description}. ${text(document.body).slice(0, 5000)}`,
    bg, ink, bgVar, inkVar, font: fontVar ?? font, weight, corner,
    avatar: avatar && file(avatar), logo: drawn, images: pictures.filter(image => image !== avatar && boxOf(image).width > 90).map(file).filter((src, i, list) => list.indexOf(src) === i).slice(0, 12),
    // For a hero: the words that are there, and each picture with its text and where it leads.
    words: { h1: heads[0]?.textContent.trim().replace(/\s+/g, " ") ?? "", p: lead?.textContent.trim().replace(/\s+/g, " ") ?? "" },
    cards: pictures.filter(image => image !== avatar && boxOf(image).width > 90).map(image => ({ src: file(image), alt: image.alt || image.closest("a, article, li, figure")?.querySelector("h2, h3, h4, figcaption, strong")?.textContent.trim() || "", to: image.closest("a[href]")?.getAttribute("href") ?? image.closest("article, li, figure")?.querySelector("a[href]")?.getAttribute("href") ?? "" })).filter(({ src }, i, list) => list.findIndex(other => other.src === src) === i).slice(0, 14),
    h1: heads.length, h2: seconds.length, lead: lead && path(lead), wide: wide.map(path), quotes: quotes.length,
    groups, press, count: countOf && path(countOf), pages: links.size, library, hero: Boolean(document.querySelector(".wa-hero")), height: root.scrollHeight, fail,
  };
}
