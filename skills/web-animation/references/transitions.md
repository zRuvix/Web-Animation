# Transitions

What happens when someone presses something. **The site makes its change as it always did; the kit
plays the way from before to after.** If the motion is off or cut short, the page is still right.

Setup finds the usual ones. The rest is a line in `presses` in `motion/site.js`
([site-file.md](site-file.md)); the site's own code isn't touched.

## Which one

| The site has | Line in `presses` | What it looks like |
|---|---|---|
| a shop, favourites, "send to…" | `".add": { fly: "img", to: ".bag" }` | a copy lifts off, turns over in the air and drops into the bag |
| cards that open a dialog: gallery, projects, recipes, team | `".card": { open: "dialog" }` | the card is picked up, turned over and laid down large; closing puts it back |
| sorting, filters, shuffle, search results | `".sort": { rearrange: ".grid" }` | everything lifts and flips into its new place |
| moving between lists: to do → done, plans, playlists | `".row button": { rearrange: ".todo, .done" }` | the item travels over; its neighbours close the gap |
| two sides of one thing: monthly/yearly, question/answer | `".billing button": { flip: ".plan" }` | it turns over in place, the new content on its other side |
| a theme switch | `".theme": { theme: true }` | the new theme opens as a circle from the button |
| links to other pages | `pages: { exit: "blinds" }`, a line of its own | the screen closes, the page changes, it opens again |

One or two on a site, for the presses that matter. If everything flips, nothing stands out. Things
pressed many times an hour (a dashboard filter, a table sort) want `how: "slide"`, or nothing.

## Page changes

A change of page with a cover takes about 1.7 seconds, or 2.2 with a word in between
(`<a href="menu.html" data-wa-turn="The menu">`). That suits a portfolio, a restaurant or a small
shop front. Where people browse many pages, leave `pages` out; setup does that too. Links to other sites, new tabs,
downloads and places on the same page are never touched.

## From code

When the change isn't a press (something arrives, a timer, a router), call it yourself. Everything
is on `window.WebMotion`:

```js
const { flyTo, openCard, rearrange, flipTo, comeIn, goOut, turnPage, openFrom } = WebMotion;

await flyTo(photo, bagButton, { how: "flip" });               // flip | spin | toss | slide
const open = openCard(card, dialog, { how: "flip" });         // flip | spin | grow
closeButton.onclick = open.close;                             // Escape and a press outside close it too
rearrange(grid, () => grid.append(...sorted));
rearrange([todo, done], () => done.append(row));
flipTo(document.querySelectorAll(".plan"), showYearly, { axis: "Y" });
comeIn(menu, "drop");                                         // elements that start with `hidden`: any entrance
goOut(menu);                                                  // and the same one backwards
turnPage(() => router.navigate("/work"), { exit: "blinds", text: "Work" });
openFrom(button, switchTheme);
```

The change may be async; the motion starts when it resolves. For `turnPage` it has to resolve when the
new page is on screen, or it opens onto the old one.

## Already handled

- Pressing again halfway: a card turns round and goes back, lists carry on from where they are.
- Lists that are built again from nothing: items are recognised by key, id, link, picture or text.
- Text is never seen backwards. Things change sides at the moment they are edge-on.
- Visitors who asked for less motion get the change at once.
- Keyboard focus goes into the dialog and back to the card.
- Things in flight pass over everything, dialogs and menus included, and never block a press.

## Watch out for

- **A list inside `overflow: hidden`** cuts off what flies out of it. Put the clipping further out.
- **A CSS `transition` on `transform`** on the same element (hover lifts) can fight. Put the hover on a child.
- **Very different shapes** stretch in the middle of `open`. It is quick, but a wide card opening into a
  tall page looks best with `flip`.
- **Items that all look the same** to the kit (no id, link or picture, same text) can't be told apart when the
  list is built again. Give them `data-id`.

## Film it

`check.mjs` presses everything in `presses` by itself and makes one picture for each. To press something
else: `--click ".card"`.
