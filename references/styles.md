# Style maker

One file, `motion/style.css`, holds everything the kit reads. Change it and the loader, the
entrances and the small touches all change together. Setup makes it from the site's own colours,
corners and heading font. To change the character later, edit the values, or make it again:

```
node "SKILL/scripts/style.mjs" make --mood heavy --bg "var(--bg)" --ink "var(--text)" --corner .1 --out <site>/motion/style.css
```

`style.mjs moods` lists the characters; `style.mjs scan <site folder>` shows the colours and fonts a site uses.

## Characters

| Mood | Feels like | Good for |
|---|---|---|
| `springy` | quick, passes its mark by about 13%, settles | portfolios, creative tools |
| `crisp` | fast and exact, no show | dashboards, developer tools |
| `playful` | big swings, visible bounce | games, kids, food |
| `heavy` | slow start, firm stop | luxury, architecture, film |
| `calm` | short distances, soft landings | health, finance, reading |
| `machine` | snaps between stops | hardware, transit, retro |

Start from one and adjust. "Faster" is `--speed`, "less bouncy" is `--bounce`,
"bolder" is `--tilt` and `--travel`.

## Options for `make`

| Option | Meaning |
|---|---|
| `--bg`, `--ink` | page background and text. Pass the site's variables: `"var(--bg)"` |
| `--line`, `--soft` | faint and medium shades. Mixed from the two above if left out |
| `--font`, `--weight` | the heading font, for the loader's words and numbers |
| `--corner` | 0 square to .5 round. Match the site's cards and avatar |
| `--bounce` | 0 none, .75 springy, 1.2 a lot |
| `--speed` | multiplies every duration. 1.2 is slower, .8 is faster |
| `--steep` | how sharply things crossing the screen speed up. 2 soft, 4.6 snaps |
| `--travel` | how far things come from, in px |
| `--tilt` | multiplies every angle |
| `--step` | gap between neighbours, in ms |
| `--dark-bg`, `--dark-ink`, `--dark-selector` | a second theme, only when the site has no variables to follow |

`var(...)` values are read where the variable is defined. If the site sets its theme on an
element other than `<html>`, define the `--wa-*` colours on that same selector too.

## The two curves

- `--wa-spring` for **arriving**: starts at once, may pass its mark, settles.
- `--wa-glide` for **crossing**: slow, fast, slow. Things that sweep over the screen.

Use them for the site's own transitions as well, so old and new motion speak the same
language: `transition: transform 300ms var(--wa-spring)`.

Scripts read the same numbers with `WebMotion.readStyle()`.
