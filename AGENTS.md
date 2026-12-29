# For any coding agent

This folder adds motion to websites. The instructions are in [SKILL.md](SKILL.md): one command
to set it up, one to film and check it. Read that file first. It is short, and the pages in
`references/` are only for the cases it names.

Working on the kit itself, not on someone's site:

- `assets/kit/` is the source. `scripts/bundle.mjs` joins it; each file may only import those before it in `order`.
- After a change in `assets/`, run `node scripts/bundle.mjs --studio`. Never edit `studio.html` by hand.
- Check a change on a real page: `node scripts/setup.mjs <a test site> --write`, then `node scripts/check.mjs <its page>`, and look at the pictures.
- No packages. Plain JavaScript and CSS that run as they are.
