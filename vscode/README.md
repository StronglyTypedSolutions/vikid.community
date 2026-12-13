# ViKiD for VS Code

Syntax colouring for [ViKiD](https://vikid.be) programs as text: the `.vikid` files that ViKiD copies and pastes (first
line `𝕍i𝕂i𝔻`). ViKiD is a visual, reactive programming language: https://vikid.be

It colours binding labels, the marks after them (🔩 ✉ 🏃 👁 🎧 ⌘ 📡 ❄), references and 🐢, method calls (`.name⧇1(`),
tracks (`↳`), text, numbers, booleans, ⊥ and ∅, colours, vectors, shapes, 🏭, 🛰️ and 🕒. Brackets match, quotes close
themselves.

The grammar is a TextMate grammar (`syntaxes/vikid.tmLanguage.json`), so other editors and highlighters that read those
(Shiki, Sublime Text, …) can use it too.

## Install
- From the Marketplace: search for **ViKiD** under Extensions.
- From a `.vsix` file: Extensions → ⋯ → Install from VSIX.

## Develop
- `npm ci`, then `npm test -- <folder>`: tokenizes every ViKiD program text in the folder (`.vikid`, `.txt`, and code
  blocks starting with `𝕍i𝕂i𝔻` in Markdown) with VS Code's own TextMate engine, and fails when some character matches no
  rule. For example `npm test -- ../ViKiD/src/WebApp/src` (420 program texts, all matched).
- `npm run package` makes the `.vsix`.
