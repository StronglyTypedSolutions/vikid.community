// Tokenizes ViKiD program texts with the VS Code TextMate engine and reports characters no rule matched
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const vsctm = require("vscode-textmate");
const oniguruma = require("vscode-oniguruma");
// Usage: npm test -- <folder> (e.g. src/WebApp/src of a ViKiD checkout), or node test/check.mjs <folder> [grammar]
const here = path.dirname(new URL(import.meta.url).pathname);
const [root, grammarFile = path.join(here, "../syntaxes/vikid.tmLanguage.json")] = process.argv.slice(2);
if (!root) {
  console.error("Give the folder with ViKiD program texts, e.g. src/WebApp/src of a ViKiD checkout");
  process.exit(2);
}
const wasm = fs.readFileSync(require.resolve("vscode-oniguruma/release/onig.wasm")).buffer;
await oniguruma.loadWASM(wasm);
const registry = new vsctm.Registry({
  onigLib: Promise.resolve({ createOnigScanner: p => new oniguruma.OnigScanner(p), createOnigString: s => new oniguruma.OnigString(s) }),
  loadGrammar: async () => vsctm.parseRawGrammar(fs.readFileSync(grammarFile, "utf8"), grammarFile),
});
const grammar = await registry.loadGrammar("source.vikid");

// Program texts: .vikid and .txt files, and ```-blocks in markdown that start with the header
const texts = [];
const walk = dir => { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const p = path.join(dir, e.name); if (e.isDirectory()) { if (e.name !== "node_modules") walk(p); } else if (/\.(vikid|txt|md|mdx)$/.test(e.name)) { const s = fs.readFileSync(p, "utf8"); if (!s.includes("𝕍i𝕂i𝔻")) continue; if (/\.(vikid|txt)$/.test(e.name)) texts.push([p, s]); else for (const m of s.matchAll(/```[^\n]*\n(𝕍i𝕂i𝔻[\s\S]*?)```/g)) texts.push([p, m[1]]); } } };
walk(root);

let unmatched = 0, chars = 0; const samples = new Map(); const scopes = new Map();
for (const [file, text] of texts) {
  let state = vsctm.INITIAL;
  for (const line of text.split("\n")) {
    const r = grammar.tokenizeLine(line, state); state = r.ruleStack;
    for (const t of r.tokens) {
      const piece = line.slice(t.startIndex, t.endIndex);
      const scope = t.scopes[t.scopes.length - 1];
      scopes.set(scope, (scopes.get(scope) || 0) + 1);
      for (const ch of piece) { if (/\s/.test(ch)) continue; chars++; if (t.scopes.length === 1) { unmatched++; const k = ch; samples.set(k, (samples.get(k) || []).concat([`${path.basename(file)}: ${line.trim().slice(0, 80)}`]).slice(0, 2)); } }
    }
  }
}
console.log(`${texts.length} texts, ${chars} characters, ${unmatched} unmatched`);
for (const [ch, where] of samples) console.log(`  ${JSON.stringify(ch)} U+${ch.codePointAt(0).toString(16)}  e.g. ${where[0]}`);
if (unmatched) process.exit(1);
