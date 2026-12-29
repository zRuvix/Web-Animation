// Turns a character ("springy", "heavy") and a site's colours into style.css. Runs in Node and in the studio.

export const moods = {
  springy: { bounce: .75, speed: 1, steep: 2.65, travel: 26, tilt: 1, step: 65, says: "quick, passes its mark a little, settles: portfolios, creative tools" },
  crisp: { bounce: .12, speed: .72, steep: 2.4, travel: 18, tilt: .5, step: 40, says: "fast and exact, no show: dashboards, developer tools" },
  playful: { bounce: 1, speed: 1.1, steep: 2.5, travel: 40, tilt: 1.5, step: 80, says: "big swings and visible bounce: games, kids, food" },
  heavy: { bounce: 0, speed: 1.35, steep: 3.4, travel: 44, tilt: .8, step: 95, says: "slow to start, firm stop: luxury, architecture, film" },
  calm: { bounce: 0, speed: 1.3, steep: 2, travel: 12, tilt: .3, step: 85, says: "short distances, soft landings: health, finance, reading" },
  machine: { bounce: .35, speed: .8, steep: 4.6, travel: 22, tilt: .9, step: 34, says: "snaps between stops: hardware, transit, retro" },
};

const round = value => +value.toFixed(3);

/** Overshooting spring: starts at once, passes 1 by an amount set by `bounce`, and settles. */
export const springAt = (t, bounce) => 1 - (1 - t) ** 4 * Math.cos((1.4 + bounce * 7.07) * t);
export const glideAt = (t, steep) => t ** steep / (t ** steep + (1 - t) ** steep);

const linear = (curve, stops) => `linear(${Array.from({ length: stops + 1 }, (_, i) => round(curve(i / stops))).join(", ")})`;

export function springPeak(bounce) {
  let peak = 1;
  for (let t = 0; t <= 1; t += .005) peak = Math.max(peak, springAt(t, bounce));
  return peak;
}

function channels(color) {
  const hex = /^#([\da-f]{3}|[\da-f]{6})$/i.exec(color?.trim() ?? "");
  if (!hex) return null;
  const full = hex[1].length === 3 ? [...hex[1]].map(c => c + c).join("") : hex[1];
  return [0, 2, 4].map(i => parseInt(full.slice(i, i + 2), 16));
}

/** WCAG contrast of two hex colours, or null when either is a variable. */
export function contrast(a, b) {
  const light = color => {
    const parts = channels(color)?.map(v => v / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
    return parts && parts[0] * .2126 + parts[1] * .7152 + parts[2] * .0722;
  };
  const [x, y] = [light(a), light(b)];
  return x === null || y === null || x === undefined || y === undefined ? null : (Math.max(x, y) + .05) / (Math.min(x, y) + .05);
}

/**
 * options: mood, plus any of bg, ink, line, soft, font, weight, corner, bounce, speed, steep, travel, tilt, step,
 * and dark: { selector or media, bg, ink } for a second theme when the site has no colour variables to follow.
 */
export function makeStyle(options = {}) {
  const mood = moods[options.mood] ? options.mood : "springy";
  const v = { corner: .25, weight: 700, bg: "#ffffff", ink: "#111111", ...moods[mood] };
  for (const [key, value] of Object.entries(options)) if (value !== undefined && value !== "") v[key] = value;
  const bounce = Math.min(1.2, Math.max(0, +v.bounce));
  const steep = Math.max(1, +v.steep);
  const peak = springPeak(bounce);
  const colors = ({ bg, ink, line, soft }) => `  --wa-bg: ${bg};
  --wa-ink: ${ink};
  --wa-line: ${line ?? "color-mix(in srgb, var(--wa-ink) 14%, var(--wa-bg))"};
  --wa-soft: ${soft ?? "color-mix(in srgb, var(--wa-ink) 48%, var(--wa-bg))"};
`;
  let css = `/* Motion style: ${mood}. Made by the web-animation skill; edit the numbers or make it again. */
:root {
${colors(v)}${v.font ? `  --wa-font: ${v.font};\n` : ""}  --wa-weight: ${v.weight};
  --wa-corner: ${+v.corner}; /* 0 square, .5 round */
  --wa-speed: ${+v.speed}; /* multiplies every duration */
  --wa-step: ${+v.step}ms; /* gap between neighbours */
  --wa-travel: ${+v.travel}px;
  --wa-tilt: ${+v.tilt}; /* multiplies every angle */
  --wa-steep: ${steep}; /* the loader's copy of --wa-glide */
  /* Arriving and settling${peak > 1.005 ? `: passes its mark by ${Math.round((peak - 1) * 100)}%` : ", with no bounce"}. */
  --wa-spring: cubic-bezier(.3, ${round(1 + (peak - 1) * 3.2)}, .5, 1);
  /* Crossing the screen: slow, fast, slow. */
  --wa-glide: cubic-bezier(${round(Math.min(.95, .22 * steep))}, 0, ${round(Math.max(.05, 1 - .22 * steep))}, 1);
}
@supports (transition-timing-function: linear(0, 1)) {
  :root {
    --wa-spring: ${linear(t => springAt(t, bounce), 28)};
    --wa-glide: ${linear(t => glideAt(t, steep), 24)};
  }
}
`;
  if (v.dark?.media) css += `@media ${v.dark.media} {\n:root {\n${colors(v.dark)}}\n}\n`;
  else if (v.dark) css += `${v.dark.selector ?? '[data-theme="dark"]'} {\n${colors(v.dark)}}\n`;
  return css;
}
