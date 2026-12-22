# Transitions

What happens when someone presses something. All of it is in `moves.js`, and all of it works
the same way: **you make the change to the page, the kit plays the way from before to after.**
If the motion is off or cut short, the page is still right.

## Which one

| The site has | Use | What it looks like |
|---|---|---|
| a shop, favourites, "send to…" | `flyTo` | a copy lifts off, turns over in the air and drops into the bag |
| cards that open: gallery, projects, recipes, team | `openCard` | the card is picked up, turned over and laid down large; closing puts it back |
| sorting, filters, shuffle, search results | `rearrange` | everything lifts and flips into its new place |
| moving between lists: to do → done, plans, playlists | `rearrange` with both lists | the item travels over; its neighbours close the gap |
| two sides of one thing: monthly/yearly, question/answer, languages | `flipTo` | it turns over in place, the new content on its other side |
| menus, messages, drawers | `comeIn`, `goOut` | any entrance, and the same one backwards |
| pages or views | `turnPage`, `linkPages` | the screen closes, the page changes, it opens again |
| a theme switch | `openFrom` | see `entrances.md` |

Use one or two on a site, for the presses that matter. If everything flips, nothing stands out.
Things pressed many times an hour (a dashboard filter, a table sort) want `slide`, or nothing.

## Using them

```js
import { flyTo, openCard, rearrange, flipTo, comeIn, goOut, turnPage, linkPages } from "./motion/moves.js";

// Shop. The count changes when it lands. how: flip | spin | toss | slide
await flyTo(photo, bagButton, { how: "flip" });
rollNumber(count, String(items.length));

// Card to page. Use a <dialog>: it brings the keyboard, Escape and the dimmed page with it.
const open = openCard(card, dialog, { how: "flip" });      // flip | spin | grow
closeButton.onclick = open.close;                          // Escape and a press outside close it too

// Order and place
rearrange(grid, () => grid.append(...sorted));
rearrange([todo, done], () => done.append(row));           // how: flip | spin | toss | slide
rearrange(grid, () => cards.forEach(c => c.hidden = !matches(c)));

// The other side. A list goes over in a wave.
flipTo(document.querySelectorAll(".plan"), showYearly, { axis: "Y" });

// Menus and messages: elements that start with the `hidden` attribute
comeIn(menu, "drop");                                      // drop, stamp, swing, rise, tumble, …
goOut(menu);
```

`change` may be async; the motion starts when it resolves. In `rearrange`, keep the same
elements and move them. If the list is built again from nothing, the kit sees all old items
leave and all new ones arrive.

## Page changes

Inside one page (a router), `exit` is any opening from `loaders.md` and `text` a word to show
between, if any:

```js
turnPage(() => router.navigate("/work"), { exit: "blinds", text: "Work" });
```

The function has to resolve when the new page is on screen, or it opens onto the old one.

A site of separate HTML files needs one line on every page, before `runLoader` or
`startReveal`, and the snippet from `head.html`, which keeps the next page covered until then:

```html
<a href="menu.html" data-wa-turn="The menu">Menu</a>
<script>WebMotion.linkPages({ exit: "blinds" }); WebMotion.runLoader({ … });</script>
```

`data-wa-turn` names the page while it changes; `data-wa-turn="off"` leaves a link alone. Links
to other sites, new tabs, downloads and places on the same page are never touched.

A page change with a cover takes about 1.7 seconds, or 2.2 with a word. That suits a portfolio
or a small shop front. People who browse many pages will feel it: there, use `openCard` and
leave plain links plain.

## Already handled

- Pressing again halfway: a card turns round and goes back, lists carry on from where they are.
- Text is never seen backwards. Things change sides at the moment they are edge-on.
- Visitors who asked for less motion get the change at once.
- Keyboard focus goes into the dialog and back to the card.
- Things in flight pass over everything, dialogs and menus included, and never block a press.

## Watch out for

- **A list inside `overflow: hidden`** cuts off what flies out of it. Put the clipping further out.
- **A CSS `transition` on `transform`** on the same element (hover lifts) can fight. Put the hover on a child.
- **Very different shapes** stretch in the middle of `openCard`. It is quick, but a wide card opening into a tall page looks best with `flip`.
- **The card's own hover style** is caught in the copy, as it is what the person saw.

## Film it

```
node "SKILL/scripts/check.mjs" <address> --out <folder> --click ".card" --size 420
```

`--click` brings the element into view, presses it and films what follows as `desktop-click.png`.
Then press it fast several times by hand, or with a script, and make sure nothing is left over.
