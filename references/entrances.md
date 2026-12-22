# Entrances and small touches

`data-wa="kind"` on an element, or `data-wa-each="kind"` on a parent to give it to every child.

## Entrances

| Kind | How it comes in | Suits |
|---|---|---|
| `flip` | turns like a coin | avatars, icons, badges |
| `tumble` | rises turning in the air and lands flat | cards |
| `deal` | dealt from a corner, spinning a little | photos, tickets, cards in a row |
| `swing` | opens like a door on its left edge | panels, wide cards |
| `stand` | stands up like a pop-up book | banners, landscapes, big pictures |
| `drop` | folds down from its top edge | table and list rows, menus |
| `stamp` | comes down large and presses flat | logos, prices, labels |
| `open` | opens from its middle outward | buttons, inputs, pills. Set `--wa-round` to its corner radius |
| `unroll` | rolls down like a blind | photos, posters, code blocks |
| `slide` | from the side, alternating in a group | lists |
| `rise` | up from below | plain paragraphs, when nothing else fits |
| `line` | grows from the left | dividers |
| `letters` | letters spring up one by one | headings |
| `words` | the same, word by word | quotes, intro paragraphs |
| `flap` | each letter turns up like a split-flap sign | names, short labels |
| `roll` | counts up from zero on digit wheels | statistics |
| `wave` | small parts turn over from left to right | calendars, dot grids, bars |

`letters`, `words` and `flap` keep links whole and keep joined scripts (Hindi, Arabic)
intact. Screen readers get the plain text, and
search engines and copying see it once in headings; `letters` and
`flap` on a `<p>` or `<span>` keep a second hidden copy, so prefer `words` there.

An element starts when it scrolls into view. Neighbours that appear together follow each
other by `--wa-step`. To hear about it: `element.addEventListener("wa:shown", …)`.

## Small touches

| Class or call | What it does |
|---|---|
| `wa-coin` | turns once around on hover |
| `wa-press` | gives a little when pressed |
| `wa-swap` | the label rolls up to a second copy: `<a class="wa-swap"><span data-text="Work">Work</span></a>` |
| `wa-under` | a line enters from the left and leaves to the right |
| `rollNumber(element, "1,204")` | turns the wheels to a new number |
| `openFrom(button, change)` | a new theme or view opens as a circle from the button. `change` must have updated the page when it returns |
| `replay(element)` | plays an entrance again |

`openFrom` finds the button correctly on phones, where the address bar shifts things.

## Add your own

Write only the starting state, so it lands on whatever design is there:

```css
@media (prefers-reduced-motion: no-preference) {
  [data-wa-on][data-wa="peel"] { transform-origin: 0 0; animation: peel var(--t) var(--wa-spring) var(--d) backwards; }
}
@keyframes peel { from { opacity: 0; transform: rotate(calc(-12deg * var(--wa-tilt))) skewX(8deg); } }
```

`--t` and `--d` are the duration and delay. Hiding before it starts, order and less motion are handled.
