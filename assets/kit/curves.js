// The motion language in numbers. style.css holds the same curves for CSS.

export const clamp = value => Math.min(1, Math.max(0, value));

/** Progress of `t` through the window from `a` to `b`, 0 to 1. */
export const span = (t, a, b) => clamp((t - a) / (b - a));

/** Slow start, fast middle, slow landing: for anything crossing the screen. */
export function glide(x, steep = 2.65) {
  const t = clamp(x);
  return t ** steep / (t ** steep + (1 - t) ** steep);
}

/** The moment `glide` reaches `value`. */
export function whenGlide(value, steep = 2.65) {
  const v = clamp(value);
  if (v === 0 || v === 1) return v;
  const ratio = (v / (1 - v)) ** (1 / steep);
  return ratio / (1 + ratio);
}

/** Mixes two [r, g, b] colours into a CSS colour. */
export const mix = (a, b, amount) =>
  `rgb(${a.map((value, i) => Math.round(value + (b[i] - value) * amount)).join(" ")})`;

/** Reads the --wa-* tokens so canvas and script motion match the CSS. */
export function readStyle() {
  const root = document.documentElement;
  const css = getComputedStyle(root);
  const number = (name, fallback) => {
    const value = parseFloat(css.getPropertyValue(name));
    return Number.isFinite(value) ? value : fallback;
  };
  // A real element resolves var(), color-mix() and light-dark(); a pixel turns any format into numbers.
  const probe = root.appendChild(document.createElement("i"));
  probe.style.display = "none";
  const pixel = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  const color = name => {
    probe.style.color = `var(${name})`;
    if (!pixel) return [128, 128, 128];
    pixel.fillStyle = getComputedStyle(probe).color;
    pixel.fillRect(0, 0, 1, 1);
    return [...pixel.getImageData(0, 0, 1, 1).data].slice(0, 3);
  };
  const style = {
    bg: color("--wa-bg"), ink: color("--wa-ink"), line: color("--wa-line"), soft: color("--wa-soft"),
    steep: number("--wa-steep", 2.65),
    speed: number("--wa-speed", 1),
    step: number("--wa-step", 60),
    corner: number("--wa-corner", .25),
    spring: css.getPropertyValue("--wa-spring").trim() || "ease-out",
    glide: css.getPropertyValue("--wa-glide").trim() || "ease-in-out",
  };
  probe.remove();
  return style;
}

export const prefersLess = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
