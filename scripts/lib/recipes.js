/*
 * What suits which site. setup.mjs picks one of these and fits it to the page it finds; read it as
 * a table when you have to choose by hand.
 *   words    how the kind is recognised in the page's own text
 *   loaders  tried in order: the first one the site has the material for. Empty means no loader
 *   marks    how each sort of thing enters. In a list, neighbouring sections take the next one
 *   pages    the change between separate HTML pages. Left out where people browse a lot
 */
export const kinds = {
  portfolio: {
    words: /\b(portfolio|my work|selected work|about me|hire me|i'm an?|i am an?|freelance|case stud(y|ies)|resume|cv)\b/gi,
    mood: "springy", loaders: ["pixels tiles", "draw iris", "block doors"], pages: "blinds",
    marks: { h1: "letters", lead: "words", h2: "words", cards: ["tumble", "swing", "deal"], photos: ["deal", "flip"], rows: "drop", stats: "roll", picture: "stand", quote: "words" },
    why: "quick with a small bounce, like someone who enjoys making things",
  },
  studio: {
    words: /\b(studio|agency|our work|our clients|we design|we build|branding|creative direction|film|production)\b/gi,
    mood: "heavy", loaders: ["draw iris", "counter blinds"], pages: "blinds",
    marks: { h1: "letters", lead: "words", h2: "words", cards: ["unroll", "swing"], photos: ["unroll", "stand"], rows: "drop", stats: "roll", picture: "stand", quote: "words" },
    why: "slow to start and firm to stop, which looks sure of itself",
  },
  shop: {
    words: /\b(add to (bag|cart|basket)|shop|store|checkout|free shipping|sale|collections?|in stock|sizes?|buy now)\b/gi,
    mood: "springy", loaders: ["pile fall", "fill lift", "block doors"],
    marks: { h1: "letters", lead: "words", h2: "words", cards: ["deal", "tumble"], photos: ["deal", "unroll"], rows: "drop", stats: "roll", picture: "stand", quote: "words" },
    why: "quick and light, and the goods are what moves",
  },
  food: {
    words: /\b(menu|restaurant|caf[eé]|coffee|bakery|bread|kitchen|dishes|reservations?|book a table|wine|bar|roast(ed|ery)?|pizza)\b/gi,
    mood: "playful", loaders: ["fill lift", "pile fall", "board split"], pages: "doors",
    marks: { h1: "letters", lead: "words", h2: "words", cards: ["deal", "tumble"], photos: ["deal", "unroll"], rows: "drop", stats: "roll", picture: "stand", quote: "words" },
    why: "big, warm movements with a visible bounce",
  },
  software: {
    words: /\b(platform|api|integrations?|start free|free trial|for teams|dashboard|developers?|deploy|workflow|automate|sdk|open source|sign up|pricing)\b/gi,
    mood: "crisp", loaders: [],
    marks: { h1: "words", lead: "rise", h2: "words", cards: ["rise", "swing"], photos: ["rise"], rows: "drop", stats: "roll", picture: "stand", quote: "words" },
    why: "fast and exact, with no loader: people come to try it, and every second before that costs",
  },
  tool: {
    words: /\b(documentation|docs|getting started|reference|changelog|overview|settings|log ?out|inbox|reports?|admin|invoices?|last 30 days)\b/gi,
    mood: "crisp", loaders: [],
    marks: { stats: "roll" },
    why: "people are here all day, so only answers to a press move and nothing makes them wait",
  },
  reading: {
    words: /\b(min read|posts?|articles?|essays?|newsletter|journal|magazine|stories|written by|archive|subscribe)\b/gi,
    mood: "calm", loaders: [],
    marks: { h1: "words", h2: "rise", cards: ["rise"], photos: ["unroll"], rows: "rise", stats: "roll", picture: "unroll", quote: "words" },
    why: "short distances and soft landings, so nothing pulls the eye off the text",
  },
  event: {
    words: /\b(tickets?|line-?up|doors open|festival|tour|concert|album|listen|tracks?|live at|venue|gig|release)\b/gi,
    mood: "machine", loaders: ["board split", "dominoes steps", "counter blinds"], pages: "split",
    marks: { h1: "flap", lead: "words", h2: "flap", cards: ["swing", "tumble"], photos: ["swing", "deal"], rows: "drop", stats: "roll", picture: "stand", quote: "words" },
    why: "snaps from one stop to the next, like a departures board",
  },
  play: {
    words: /\b(game|play now|levels?|players?|kids|toys?|fun|quests?|puzzle|wishlist on|early access|monsters?)\b/gi,
    mood: "playful", loaders: ["block doors", "mosaic dissolve", "dominoes steps"], pages: "tiles",
    marks: { h1: "letters", lead: "words", h2: "letters", cards: ["tumble", "deal"], photos: ["flip", "deal"], rows: "slide", stats: "roll", picture: "stand", quote: "words" },
    why: "big swings and a visible bounce, because that is the point of it",
  },
  luxury: {
    words: /\b(hotel|suites?|architects?|architecture|interiors?|villas?|estate|residences?|jewell?ery|atelier|couture|watches|spa|heritage|bespoke)\b/gi,
    mood: "heavy", loaders: ["draw iris", "fill lift", "counter blinds"], pages: "lift",
    marks: { h1: "words", lead: "words", h2: "words", cards: ["unroll", "stand"], photos: ["unroll", "stand"], rows: "drop", stats: "roll", picture: "unroll", quote: "words" },
    why: "slow and weighty, with nothing that bounces",
  },
  care: {
    words: /\b(health|clinic|patients?|doctors?|therap(y|ist)|insurance|bank(ing)?|savings|invest(ing|ments?)?|legal|law firm|school|courses?|charity|donate|wellbeing)\b/gi,
    mood: "calm", loaders: [],
    marks: { h1: "words", lead: "rise", h2: "rise", cards: ["rise", "swing"], photos: ["unroll"], rows: "drop", stats: "roll", picture: "unroll", quote: "words" },
    why: "calm and short: people here want to feel safe, not entertained",
  },
};

/** The first loader of the recipe that this site has the material for. */
export function chooseLoader(kind, { name = "", avatar, images = [], logo }, wished) {
  const short = [...name].length;
  const can = {
    pixels: () => avatar ? { image: avatar } : null,
    mosaic: () => avatar || images[0] ? { image: avatar ?? images[0] } : null,
    pile: () => images.length > 2 ? { images: images.slice(0, 6) } : null,
    draw: () => logo ? { svg: logo } : null,
    fill: () => short && short <= 10 ? { text: name } : null,
    board: () => short && short <= 12 ? { text: name } : null,
    block: () => short ? { text: name } : null,
    drum: () => null,
    counter: () => ({}),
    dominoes: () => ({}),
  };
  const always = { pixels: { text: name.slice(0, 1) || "A" }, mosaic: { text: name.slice(0, 2) || "A" }, pile: { text: name }, fill: { text: name }, board: { text: name }, drum: { words: [name], text: name }, block: { text: name } };
  if (wished.indicator) {
    const pair = Object.values(kinds).flatMap(({ loaders }) => loaders).find(pair => pair.startsWith(wished.indicator))?.split(" ")[1];
    return { indicator: wished.indicator, exit: wished.exit ?? pair ?? { drum: "peel" }[wished.indicator] ?? "tiles", ...can[wished.indicator]?.() ?? always[wished.indicator] };
  }
  for (const pair of [...kinds[kind].loaders, "counter blinds"]) {
    const [indicator, exit] = pair.split(" "), show = can[indicator]();
    if (show) return { indicator, exit: wished.exit ?? exit, ...show };
  }
}
