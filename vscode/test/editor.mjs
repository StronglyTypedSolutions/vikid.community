// Compares the extension with ViKiD's own text editor: the same parts of a program text, in the same colours.
// Usage: npm run test:editor -- <ViKiD checkout> (Node 24: it reads the editor's TypeScript)
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
const require = createRequire(import.meta.url);
const vsctm = require("vscode-textmate");
const oniguruma = require("vscode-oniguruma");
const here = path.dirname(new URL(import.meta.url).pathname);
const checkout = process.argv[2];
if (!checkout) {
  console.error("Give the folder of a ViKiD checkout");
  process.exit(2);
}
const editor = path.resolve(checkout, "src/WebApp/src/game/textEditor");
const { tokenize } = await import(pathToFileURL(path.join(editor, "highlight.ts")));

await oniguruma.loadWASM(fs.readFileSync(require.resolve("vscode-oniguruma/release/onig.wasm")).buffer);
const grammarFile = path.join(here, "../syntaxes/vikid.tmLanguage.json");
const registry = new vsctm.Registry({
  onigLib: Promise.resolve({ createOnigScanner: p => new oniguruma.OnigScanner(p), createOnigString: s => new oniguruma.OnigString(s) }),
  loadGrammar: async () => vsctm.parseRawGrammar(fs.readFileSync(grammarFile, "utf8"), grammarFile),
});
const grammar = await registry.loadGrammar("source.vikid");

const defaults = JSON.parse(fs.readFileSync(path.join(here, "../package.json"), "utf8")).contributes.configurationDefaults["editor.tokenColorCustomizations"];
const typeOfScope = new Map(defaults["[*Dark*]"].textMateRules.flatMap(rule => rule.scope.map(scope => [scope, rule.name.replace("ViKiD ", "")])));

let wrong = 0;
function report(message) {
  if (wrong++ < 20) {
    console.log(message);
  }
}

// The colours: dark themes as the editor, light themes as its print
const long = colour => colour === "white" ? "#ffffff" : colour.length === 4 ? "#" + [...colour.slice(1)].map(c => c + c).join("") : colour;
const read = (file, regEx) => Object.fromEntries([...fs.readFileSync(path.join(editor, file), "utf8").matchAll(regEx)].map(m => [m[1], long(m[2])]));
const expected = {
  "[*Dark*]": read("TextEditor.module.scss", /^\.(\w+) \{ color: (\S+?); \}/gm),
  "[*Light*]": read("printProgram.ts", /(\w+): "(#\w+)"/g),
};
for (const [theme, colours] of Object.entries(expected)) {
  const ours = Object.fromEntries(defaults[theme].textMateRules.map(rule => [rule.name.replace("ViKiD ", ""), rule.settings.foreground]));
  for (const type of new Set([...Object.keys(colours), ...Object.keys(ours)])) {
    if (type !== "plain" && colours[type] !== ours[type]) {
      report(`${theme} ${type}: ${colours[type]} in the editor, ${ours[type]} here`);
    }
  }
}

// The parts, for each program text of ViKiD
const lines = new Set();
for (const entry of fs.readdirSync(path.resolve(checkout, "src/WebApp/src"), { recursive: true })) {
  if (/\.(vikid|txt|md)$/.test(entry)) {
    const text = fs.readFileSync(path.resolve(checkout, "src/WebApp/src", entry), "utf8");
    const programs = entry.endsWith(".md") ? [...text.matchAll(/```[^\n]*\n(𝕍i𝕂i𝔻[^]*?)```/g)].map(m => m[1]) : text.includes("𝕍i𝕂i𝔻") ? [text] : [];
    programs.forEach(program => program.split("\n").forEach(line => lines.add(line)));
  }
}
// What those texts don't have: txt, marks, names in a natural language
for (const line of [
  "𝕍i𝕂i𝔻 txt v1 s36", "speed📡❄: a1.max(-2.5e3) + 'it' or orb🐢,", "or: (a and b) ^ 2 - T↳x,", "ω🔩: ⧼1 ↦ ⟨1 -2⟩⧽ ∪ {3},", "a: ●.«add»⧇1(∅nℕ♨️),",
  "\"my name\"✉: π * ∅\"Ln\",", "🌐 nl {", "  size⚠: 'grootte',", "x: 🛰️@mouse, y: 🏭.key('a') // 2 % 3 != 1,", "{* a: «⊥» }",
]) {
  lines.add(line);
}

for (const line of lines) {
  const editorTypes = tokenize(line).flatMap(([type, text]) => Array(text.length).fill(type ?? "plain"));
  for (const token of grammar.tokenizeLine(line, vsctm.INITIAL).tokens) {
    const scope = token.scopes.at(-1);
    // The older notation: the editor doesn't write it, and shows it as plain text
    if (scope === "keyword.operator.old.vikid" || line.slice(token.startIndex, token.endIndex).startsWith("‘")) {
      continue;
    }
    for (let i = token.startIndex; i < Math.min(token.endIndex, line.length); i++) {
      const type = typeOfScope.get(scope) ?? "plain";
      if (type !== editorTypes[i] && line[i].trim()) {
        report(`${JSON.stringify(line.slice(token.startIndex, token.endIndex))} is ${editorTypes[i]} in the editor, ${type} here: ${line.trim().slice(0, 100)}`);
        break;
      }
    }
  }
}
console.log(`${lines.size} lines and the colours compared with ViKiD's text editor, ${wrong} different`);
if (wrong) process.exit(1);
