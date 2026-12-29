# site.js, line by line

Setup writes `motion/site.js`. Everything that moves is chosen there. Every line is optional:
leave one out and that part doesn't happen. Paths are written as seen from `site.js`.

```js
window.waSite = {
  loader:  { indicator: "fill", exit: "lift", text: "Rye & Sons" },
  marks:   { h1: "letters", ".intro p": "words", ".cards": "each tumble" },
  presses: { ".add": { fly: "img", to: ".bag" }, ".sort": { rearrange: ".cards" } },
  counts:  ".bag-count",
  pages:   { exit: "lift" },
};
```

Leave the part below it alone: it hides what will enter before the page is painted.

## loader

`{ indicator, exit, … }`. What each one looks like and needs: [loaders.md](loaders.md).

| Key | Default | Meaning |
|---|---|---|
| `indicator` | `"pixels"` | what shows the loading |
| `exit` | `"tiles"` | how the screen opens |
| `text`, `image`, `images`, `svg`, `words` | none | what the indicator shows. Which it takes is in loaders.md |
| `minMs` | 1400 | shortest time before the ending plays |
| `maxMs` | 8000 | opens anyway after this |
| `assets` | none | extra files to wait for. Fonts and visible pictures are counted already |
| `once` | `"session"` | once a visit. `"always"`: on every full load |

## hero

`{ at: ".wa-hero", shape: "ring" }`. Pictures that load onto a pile and open around the headline.
It has a loader of its own, so with a `hero` the `loader` line is ignored.

| Key | Default | Meaning |
|---|---|---|
| `at` | `".wa-hero"` | where it is |
| `shape` | `"spiral"` | `spiral`, `ring`, `orbit`, `wave`, `tunnel`, `fan`, or an object of your own ([new-pieces.md](new-pieces.md)) |
| `drift` | 1 | how fast it moves by itself. 0 stands still |
| `ratio` | 1.4, spiral 1.6 | width of a picture divided by its height |
| `loadMs`, `openMs` | 1300 and 1900, spiral 1800 and 2400 | time for the pile, and for opening |
| `maxWaitMs` | 10000 | opens with what has come by then |

| Shape | Looks like | Headline |
|---|---|---|
| `spiral` | a band of pictures wound around the headline, drawn with WebGL (without it: `orbit`) | middle |
| `ring` | a carousel seen from a little above | top |
| `orbit` | an ellipse around the headline | middle |
| `wave` | a band rolling across the screen | top |
| `tunnel` | pictures fly past, out from behind the headline | middle |
| `fan` | held like a hand of cards | top |

The page needs this, with 6 to 14 pictures. Setup prints it with the site's own words and pictures:

```html
<section class="wa-hero">
  <div class="wa-hero-words"><h1>Two weeks in the north</h1><p>One line under it.</p></div>
  <ul class="wa-pictures">
    <li><a href="/trips/lofoten"><img src="/lofoten.webp" alt="Red huts under a cliff"></a></li>
  </ul>
</section>
```

Links work, it can be dragged, the wheel pushes it, and Tab brings each picture to the front.
Pictures are cropped to `ratio`. Keep them about twice their size on the page and no larger.

## marks

`"selector": "kind"`: how something enters when it scrolls into view. All kinds:
[entrances.md](entrances.md).

- `".cards": "each tumble"` gives it to every child of `.cards`, one after the other.
- The first line that matches an element wins. A `data-wa` attribute in the page wins over all of them.
- `class="wa-skip"` keeps an element and everything in it out.
- `letters`, `words` and `flap` cut text into pieces. Don't use them on text the site changes by itself.

## presses

`"selector": { … }`: what happens around the site's own change. **The site's code stays as it
is.** The press is noticed first, the site does what it always did, and the way from before to
after is played. More in [transitions.md](transitions.md).

| Line | When |
|---|---|
| `{ fly: "img", to: ".bag" }` | a copy of the nearest `img` flies into `.bag` |
| `{ rearrange: ".grid" }` | the children of `.grid` travel to their new places. Two lists: `".todo, .done"` |
| `{ flip: ".plan" }` | each `.plan` turns over, with the new content on its other side. `axis: "Y"` turns it sideways |
| `{ open: "dialog" }` | the pressed card turns over and becomes the dialog. `close: ".x"` names the button that closes it, if it isn't clear from its label |
| `{ theme: true }` | the new theme opens as a circle from the button |

`how: "flip"`, `"spin"`, `"toss"` or `"slide"` changes the way things travel (`open`: `flip`, `spin`, `grow`).

`rearrange` recognises an item that was built again by its `data-key`, `data-id`, `id`, link,
picture or text, in that order. Lists without any of those get `data-id`.

## counts

`".bag-count"`: a number that turns wheel by wheel whenever the site changes it.

## pages

`{ exit: "blinds" }`: links to other pages of the site close the screen and open the next page.
For sites of separate HTML files. `data-wa-turn="The menu"` on a link shows a word in between,
`data-wa-turn="off"` leaves that link alone. In a framework use `turnPage` ([transitions.md](transitions.md)).

## Speed and feel

They are in `style.css`, next to it: `--wa-speed` (1.2 slower, .8 faster), `--wa-tilt` (angles),
`--wa-step` (gap between neighbours). For another character: `setup.mjs … --mood heavy --again --write`,
or `style.mjs` ([styles.md](styles.md)).
