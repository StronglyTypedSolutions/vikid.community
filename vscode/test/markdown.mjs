// ViKiD code blocks in Markdown (```vikid-script): every character inside gets a ViKiD colour, nothing outside does.
// Markdown's own grammar is VS Code's: a one-rule stand-in here, enough for the injection to work on.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const vsctm = require("vscode-textmate");
const oniguruma = require("vscode-oniguruma");
const here = path.dirname(new URL(import.meta.url).pathname);
const markdownFile = process.argv[2];
const files = {
  "source.vikid": path.join(here, "../syntaxes/vikid.tmLanguage.json"),
  "markdown.vikid.codeblock": path.join(here, "../syntaxes/vikid.markdown.tmLanguage.json"),
};
const markdownStandIn = JSON.stringify({ scopeName: "text.html.markdown", patterns: [{ match: ".+", name: "markup.paragraph.markdown" }] });

await oniguruma.loadWASM(fs.readFileSync(require.resolve("vscode-oniguruma/release/onig.wasm")).buffer);
const registry = new vsctm.Registry({
  onigLib: Promise.resolve({ createOnigScanner: p => new oniguruma.OnigScanner(p), createOnigString: s => new oniguruma.OnigString(s) }),
  loadGrammar: async scope => scope === "text.html.markdown"
    ? vsctm.parseRawGrammar(markdownFile ? fs.readFileSync(markdownFile, "utf8") : markdownStandIn, markdownFile ?? "markdown.json")
    : files[scope] ? vsctm.parseRawGrammar(fs.readFileSync(files[scope], "utf8"), files[scope]) : null,
  getInjections: scope => scope === "text.html.markdown" ? ["markdown.vikid.codeblock"] : undefined,
});
const markdown = await registry.loadGrammar("text.html.markdown");

// [line, where]: where is "vikid" (inside a ViKiD block), "fence" or "text" (anything else)
const lines = [
  ["An answer of the AI assistant:", "text"],
  ["```vikid-script", "fence"],
  ["𝕍i𝕂i𝔻 asm v261215.22.19-129-gc83881546 s35", "vikid"],
  ["{ ", "vikid"],
  ["  ⌂: {* ", "vikid"],
  ["    \"mouse down?\": «🏭.mouseButton(0.0, ☑)»,", "vikid"],
  ["    speed: 5.0,", "vikid"],
  ["    \"start position\": -10.filterOnRight(☑.merge(\"outside?\"🐢)),", "vikid"],
  ["    position: \"start position\".integral(speed.ite(\"mouse down?\", 0.0)),", "vikid"],
  ["    \"outside?\": position.gt(10.0),", "vikid"],
  ["    ball: ●.translateX(position)", "vikid"],
  ["  }", "vikid"],
  ["}", "vikid"],
  ["```", "fence"],
  ["- In a list, with tildes and the short tag:", "text"],
  ["  ~~~ViKiD", "fence"],
  ["  { ⌂: { a: 1.add(2) } }", "vikid"],
  ["  ~~~", "fence"],
  ["Another language stays as it is:", "text"],
  ["```js", "text"],
  ["const speed = 5;", "text"],
  ["```", "text"],
];

let failures = 0;
let state = vsctm.INITIAL;
for (const [line, where] of lines) {
  const result = markdown.tokenizeLine(line, state);
  state = result.ruleStack;
  for (const token of result.tokens) {
    const piece = line.slice(token.startIndex, token.endIndex);
    if (!piece.trim()) {
      continue;
    }
    const last = token.scopes[token.scopes.length - 1];
    const ok = where === "vikid"
      ? token.scopes.includes("meta.embedded.block.vikid") && last.endsWith(".vikid") && last !== "meta.embedded.block.vikid"
      : where === "fence"
        ? token.scopes.includes("markup.fenced_code.block.markdown") && !last.endsWith(".vikid")
        : !token.scopes.some(scope => scope.includes("vikid"));
    if (!ok) {
      failures++;
      console.log(`${where}: ${JSON.stringify(piece)} in ${JSON.stringify(line)} has ${token.scopes.join(" ")}`);
    }
  }
}
console.log(`ViKiD in Markdown: ${lines.length} lines, ${failures} wrong`);
if (failures) process.exit(1);
