# Asset maker

Original artwork from the command line. Drawings use `currentColor`, so placed inline they
take the site's ink and follow its theme. The script is `SKILL/scripts/assets.mjs`.

```
node assets.mjs scene hills --seed 4 --out banner.svg
node assets.mjs pattern crosses --out tile.svg
node assets.mjs pixels photo.jpg --side 16 --out mark.svg
node assets.mjs pixels --text "R" --font Georgia --side 16 --out mark.svg
node assets.mjs dither photo.jpg --width 960 --cell 3 --out photo.png
node assets.mjs sound tap --out tap.wav
```

| Maker | Kinds | Use |
|---|---|---|
| `scene` | `hills`, `waves`, `city`, `clouds` | banners, footers, empty states, 404 pages |
| `pattern` | `dots`, `grid`, `crosses`, `steps`, `grain` | quiet texture behind a section |
| `pixels` | a picture, or `--text` | tab icons, avatars, a small mark. `--ink` makes a photo one colour |
| `dither` | a picture | photos that don't match each other become one set in the site's ink |
| `sound` | `tap`, `tick`, `flip`, `pop`, `land`, `whoosh`, `chime` | feedback for a press or a loader's words |

## Notes

- **Seeds.** The same seed always gives the same scene. Try several and look at them; some
  are much better than others. `--columns` and `--rows` set the shape and how coarse it is:
  180 x 48 is a wide banner, 60 x 60 a square. `--no-sky` leaves out the moon and stars.
- **In one colour, following the theme:** inline the SVG, or use the file as a mask:
  `background: currentColor; mask: url(photo.png) center / cover no-repeat;`
  As a plain `<img>`, `currentColor` turns black.
- **Dithered photos** need clear light and dark. Raise `--contrast` for flat ones, and use
  `--invert` for light ink on a dark page. Show them at their own size or an exact multiple,
  with `image-rendering: pixelated`, or the dots blur.
- **Letters** below `--side 14` break up in thin fonts. Use a bold one.
- **Sounds** only play after the visitor has pressed something, and only where they expect
  it. Keep them quiet (`--volume .3`) and give a way to turn them off.
- `pixels` and `dither` need Chrome, Edge or Chromium. Set `CHROME_PATH` if it isn't found.
- Only use pictures the person owns or has the rights to.
