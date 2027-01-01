import { readFileSync } from "node:fs";

const read = file => readFileSync(new URL("../" + file, import.meta.url), "utf8").trim();
const notes = ["native", "site-file", "loaders", "entrances", "transitions", "styles", "assets", "frameworks", "new-pieces"];
const main = read("SKILL.md").replace(/^---[\s\S]*?\n---\n+/, "");
const intro = "This guide works as a chat attachment. Use the browser-native patterns with supplied code. The setup commands and configuration examples require the [Web Animation kit](https://github.com/zRuvix/Web-Animation/releases/latest/download/Web-Animation.zip).";
const sections = [main.replace("# Web Animation", "# Web Animation\n\n" + intro)];
for (const name of notes) {
  sections.push(`<a id="ref-${name}"></a>\n\n${read("references/" + name + ".md")}`);
}
console.log(sections.join("\n\n").replace(/\]\((?:references\/)?([\w-]+)\.md\)/g, "](#ref-$1)"));
