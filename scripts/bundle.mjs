import { copyFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { build } from "../skills/web-animation/scripts/bundle.mjs";

export { webMotion } from "../skills/web-animation/scripts/bundle.mjs";

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  build();
  if (process.argv.includes("--studio")) {
    copyFileSync(new URL("../skills/web-animation/studio.html", import.meta.url), new URL("../studio.html", import.meta.url));
  }
}
