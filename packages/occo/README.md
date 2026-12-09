<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/brand/header-dark.svg">
    <img src="docs/brand/header-light.svg" width="560" alt="OCCO — Empower OpenCode with autocomplete.">
  </picture>
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/@lyl-build/occo"><img src="https://img.shields.io/npm/v/@lyl-build/occo?color=0F766E&label=npm" alt="npm version"></a>
  <a href="https://github.com/lyl-build/occo/actions/workflows/check.yml"><img src="https://github.com/lyl-build/occo/actions/workflows/check.yml/badge.svg" alt="Check"></a>
  <img src="https://img.shields.io/badge/OpenCode-%E2%89%A5%202.3-18181B" alt="OpenCode 2.3 or later">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-57575E" alt="MIT license"></a>
</p>

<p align="center"><b>English</b> · <a href="README.zh-CN.md">简体中文</a></p>

<p align="center">
  Tired of scrolling back to copy a reply, retyping the same prompts, or sending messy rough drafts?<br>
  <b>OCCO adds autocomplete from your conversation and saved prompts—plus three-mode prompt rewriting with <code>boom</code>.</b>
</p>

## Quick start

```sh
opencode plugin add @lyl-build/occo
```

Restart OpenCode, type a few characters, press <kbd>↓</kbd> to choose a suggestion, then <kbd>Enter</kbd> to insert it. Or finish a rough draft with a space and `boom` to rewrite it before sending.

## 💬 Reuse the conversation

Type a few characters from an earlier reply—even inside a Markdown table—to continue from the match to the end of that sentence or cell fragment. Code completes from the matched character to the end of its block.

[![Typing “Start with this: Add” offers three regression-test suggestions from the conversation table.](docs/conversation-en-framed.png)](docs/conversation-en.png)

## ⭐ Reuse your prompts

Save prompts you reuse often. Next time, type the first few letters to autocomplete the full prompt.

[![Typing “review” offers three saved prompts with single-line, multiline and folded previews.](docs/library-en-framed.png)](docs/library-en.png)

## ✨ Optimize prompts (`boom`)

Write a rough draft and append `boom` after a space or newline to pin three rewrite options at the top of the menu. Press <kbd>↓</kbd> to choose a mode and <kbd>Enter</kbd> to generate:

- **✨ Clarify & structure** — Clean up rough draft, keep exact scope.
- **🔥 Deeper, not bigger** *(from `@felixrieseberg`)* — Raw sources, real tools & outside checks without expanding scope.
- **🚀 Unreal, yet provable** *(from `@poteto`)* — 10x–100x leaps, radical cuts, property tests & formal invariants.

[![Typing a rough draft ending in “boom” pins ✨ Clarify & structure, 🔥 Deeper, not bigger and 🚀 Unreal, yet provable at the top of the menu.](docs/optimize-en-framed.png)](docs/optimize-en.png)

Results open in a preview dialog—never auto-sent—where you can press <kbd>Enter</kbd> to replace the draft, <kbd>Ctrl</kbd>+<kbd>E</kbd> to edit inline (<kbd>Ctrl</kbd>+<kbd>R</kbd> to replace), <kbd>Ctrl</kbd>+<kbd>S</kbd> to save to the library, or <kbd>Esc</kbd> to discard.

[![The centered preview dialog shows the rewritten prompt with Discard, Edit, Save and Replace actions.](docs/optimize-preview-en-framed.png)](docs/optimize-preview-en.png)

## Why OCCO

- **Enter still sends.** Nothing is selected until you press <kbd>↑</kbd>/<kbd>↓</kbd>, and rewrites always open in a preview dialog—never auto-sent.
- **Works where you read.** Matches prose, table cells and code blocks across every page of the current session.
- **Uses your active OpenCode model.** Prompt rewriting runs through OpenCode's native `session.generate` (falling back on Home) with zero extra API keys and no chat-history clutter.
- **Preserves native attachments.** Replacing a draft keeps `@file` and image attachment marks intact, and expands collapsed pasted blocks cleanly.
- **Easy to undo.** An insertion is one undo step; a replacement is two.
- **Stays local.** Saved prompts never leave your OpenCode configuration; no titles or folders to manage.

## Keys

Type three English letters or two Chinese characters to get suggestions, or append `boom` after whitespace to rewrite a draft. 💬 completes conversation text from the match; ⭐ inserts a saved prompt in full; ✨ / 🔥 / 🚀 open the rewrite preview.

| Action | How |
| --- | --- |
| Choose and insert / run | <kbd>↑</kbd>/<kbd>↓</kbd>, then <kbd>Enter</kbd> |
| Save the selected suggestion | <kbd>Ctrl</kbd>+<kbd>S</kbd> |
| Close suggestions | <kbd>Esc</kbd> |
| Open or close the menu manually | <kbd>F12</kbd> |
| Rewrite rough draft | Append `boom` (or Command palette → **OCCO**), then <kbd>↑</kbd>/<kbd>↓</kbd> and <kbd>Enter</kbd> |
| Apply / retry / discard rewrite | <kbd>Enter</kbd> to replace (or retry on error); <kbd>Esc</kbd> to cancel or discard |
| Edit or save rewrite in preview | <kbd>Ctrl</kbd>+<kbd>E</kbd> to edit (<kbd>Ctrl</kbd>+<kbd>R</kbd> to replace); <kbd>Ctrl</kbd>+<kbd>S</kbd> to save without closing |
| Save your draft | Command palette → **OCCO** → **Save current prompt**, then <kbd>Ctrl</kbd>+<kbd>S</kbd> |
| Reuse a saved prompt | Command palette → **OCCO** → **Open prompt library**, then <kbd>Ctrl</kbd>+<kbd>R</kbd> |

The menu shows up to eight rows, with up to three preview rows per match. Conversation suggestions use all completed user and assistant messages in the current session, appearing as history pages load.

<details>
<summary><b>Update or uninstall</b></summary>

`opencode plugin list` shows installed plugins, `opencode plugin update` upgrades to the latest release, and `opencode plugin remove @lyl-build/occo` uninstalls.

</details>

<details>
<summary><b>Offline or from source</b></summary>

Installing the package with npm alone does not register the plugin—OpenCode never scans `node_modules`. For an offline or source install, build with Bun 1.4.3 from the repository root:

```sh
bun install --frozen-lockfile
cd packages/occo
bun run build
```

Run `npm pack @lyl-build/occo` instead to get `lyl-build-occo-0.2.1.tgz` with the same files—extract it and skip the build.

From the plugin directory (`packages/occo`, `node_modules/@lyl-build/occo`, or the extracted `package`), generate its configuration:

```sh
bun -e "console.log(JSON.stringify({plugins:[require('node:url').pathToFileURL(process.cwd()).href]},null,2))"
```

Add the file URL to `plugins` in your OpenCode configuration environment's `cli.json`, keeping existing entries. Use the **package directory**, not `dist/tui.js`, then restart OpenCode. Remove the entry to disable OCCO.

</details>

---

<p align="center">
  <a href="docs/usage.md">Usage details</a> · <a href="CONTRIBUTING.md">Contributing</a> · <a href="VALIDATION.md">Tests and limitations</a><br>
  <a href="LICENSE">MIT License</a> · <a href="THIRD_PARTY_NOTICES.md">Third-party notices</a>
</p>
