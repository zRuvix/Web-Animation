/** ["make", "--mood", "calm", "--ink-only"] → { _: ["make"], mood: "calm", "ink-only": true } */
export function readArgs(list = process.argv.slice(2)) {
  const args = { _: [] };
  for (let i = 0; i < list.length; i++) {
    if (!list[i].startsWith("--")) { args._.push(list[i]); continue; }
    const [name, inline] = list[i].slice(2).split(/=(.*)/s);
    args[name] = inline ?? (list[i + 1] !== undefined && !list[i + 1].startsWith("--") ? list[++i] : true);
  }
  return args;
}

export function fail(message) {
  console.error(message);
  process.exit(1);
}
