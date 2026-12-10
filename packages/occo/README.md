<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/lyl-build/occo/v0.3.1/docs/brand/lockup-dark.svg">
    <img src="https://raw.githubusercontent.com/lyl-build/occo/v0.3.1/docs/brand/lockup-light.svg" width="584" alt="OCCO — Type less. Prompt better. Autocomplete and prompt rewriting for OpenCode.">
  </picture>
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/@lyl-build/occo"><img src="https://img.shields.io/npm/v/@lyl-build/occo?color=B45309&label=npm" alt="npm version"></a>
  <a href="https://www.npmjs.com/package/@lyl-build/occo"><img src="https://img.shields.io/npm/dm/@lyl-build/occo?color=0E1116&label=downloads" alt="npm downloads"></a>
  <a href="https://github.com/lyl-build/occo/actions/workflows/check.yml"><img src="https://github.com/lyl-build/occo/actions/workflows/check.yml/badge.svg" alt="Check"></a>
  <img src="https://img.shields.io/badge/OpenCode-%E2%89%A5%202.3-0E1116" alt="OpenCode 2.3 or later">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-5B616B" alt="MIT license"></a>
</p>

<p align="center"><b>English</b> · <a href="README.zh-CN.md">简体中文</a></p>

<p align="center">
  <a href="#quick-start">Quick start</a> · <a href="#features">Features</a> · <a href="#keys">Keys</a> · <a href="docs/usage.md">Usage details</a> · <a href="CHANGELOG.md">Changelog</a>
</p>

OCCO is a plugin for the OpenCode terminal UI. As you type, it suggests text from the current conversation and your saved prompts. End a rough draft with `boom` and it rewrites the draft with your active model—you review the result before anything is sent.

| 💬 Reuse the conversation | ⭐ Reuse your prompts | ✨ Rewrite with `boom` |
| --- | --- | --- |
| Continue from any earlier reply, table cell or code block without scrolling back to copy. | Type the first few letters of a saved prompt to insert all of it. | Turn a rough draft into a clear prompt in one of three modes, then edit, save or replace. |

## Quick start

```sh
opencode plugin add @lyl-build/occo
```

Restart OpenCode, type a few characters, press <kbd>↓</kbd> to choose a suggestion, then <kbd>Enter</kbd> to insert it. Or finish a rough draft with a space and `boom` to rewrite it before sending.

Requires OpenCode 2.3.0 or later. No API keys or extra configuration: rewrites use the model OpenCode already has selected.

## Features

### 💬 Reuse the conversation

Type a few characters from an earlier reply—a file path, a table cell, a sentence or code—to continue from the match to the end of that fragment. No scrolling back, no mouse selection, no mistyped paths. Code completes from the matched character to the end of its block.

[![In a session about double charges, typing “Patch the retry in src” offers the three file:line locations from the agent's review table.](https://raw.githubusercontent.com/lyl-build/occo/v0.3.1/docs/conversation-en-framed.png)](https://raw.githubusercontent.com/lyl-build/occo/v0.3.1/docs/conversation-en.png)

### ⭐ Reuse your prompts

Save the prompts you keep rewriting—review checklists, release steps, house rules. Next time, type the first few letters to insert the full prompt.

[![Typing “review” offers three saved code-review prompts with single-line, two-line and folded four-line previews.](https://raw.githubusercontent.com/lyl-build/occo/v0.3.1/docs/library-en-framed.png)](https://raw.githubusercontent.com/lyl-build/occo/v0.3.1/docs/library-en.png)

### ✨ Rewrite with `boom`

Write a rough draft and append `boom` after a space or newline to pin three rewrite options at the top of the menu. Press <kbd>↓</kbd> to choose a mode and <kbd>Enter</kbd> to generate:

- **✨ Clarify & structure** — Clean up rough draft, keep exact scope.
- **🔥 Deeper, not bigger** *(from `@felixrieseberg`)* — Raw sources, real tools & outside checks without expanding scope.
- **🚀 Unreal, yet provable** *(from `@poteto`)* — 10x–100x leaps, radical cuts, property tests & formal invariants.

[![A rough draft about a flaky checkout test ends in “boom”; the menu pins ✨ Clarify & structure, 🔥 Deeper, not bigger and 🚀 Unreal, yet provable.](https://raw.githubusercontent.com/lyl-build/occo/v0.3.1/docs/optimize-en-framed.png)](https://raw.githubusercontent.com/lyl-build/occo/v0.3.1/docs/optimize-en.png)

Results open in a preview dialog—never auto-sent—where you can press <kbd>Enter</kbd> to replace the draft, <kbd>Ctrl</kbd>+<kbd>E</kbd> to edit inline (<kbd>Ctrl</kbd>+<kbd>R</kbd> to replace), <kbd>Ctrl</kbd>+<kbd>S</kbd> to save to the library, or <kbd>Esc</kbd> to discard.

[![The Deeper, not bigger preview turns the draft into three verifiable steps: await the mock, grep for other sleeps, run the spec 200 times. Discard, Edit, Save and Replace actions sit below.](https://raw.githubusercontent.com/lyl-build/occo/v0.3.1/docs/optimize-preview-en-framed.png)](https://raw.githubusercontent.com/lyl-build/occo/v0.3.1/docs/optimize-preview-en.png)

## Why OCCO

- **Enter still sends.** Nothing is selected until you press <kbd>↑</kbd>/<kbd>↓</kbd>, and rewrites always open in a preview dialog—never auto-sent.
- **Works where you read.** Matches prose, table cells and code blocks across every page of the current session.
- **Uses your active OpenCode model.** Rewrites run through OpenCode's native `session.generate`—or, on the Home screen before a session exists, its text generation with the selected model—with no extra API keys and nothing added to chat history.
- **Preserves native attachments.** Replacing a draft keeps `@file` and image attachment marks intact, and expands collapsed pasted blocks cleanly.
- **Easy to undo.** An insertion is one undo step; a replacement is two.
- **Clear about your data.** Saved prompts stay in your local OpenCode configuration, with no titles or folders to manage. `boom` sends your draft and session context to your active model, just like sending a message.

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

## Compatibility

| | Supported |
| --- | --- |
| OpenCode | 2.3.0 or later, below 3 (TUI only) |
| OpenTUI | 0.8.4 or later, below 1 |
| Tested on | Windows x64 (Windows Terminal) and Ubuntu 24.04 x64 (X11) |

macOS is expected to work but has not been validated. See [VALIDATION.md](VALIDATION.md) for test coverage and known limitations.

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

Run `npm pack @lyl-build/occo` instead to get `lyl-build-occo-0.3.1.tgz` with the same plugin—extract it and skip the build.

From the plugin directory (`packages/occo`, `node_modules/@lyl-build/occo`, or the extracted `package`), generate its configuration:

```sh
bun -e "console.log(JSON.stringify({plugins:[require('node:url').pathToFileURL(process.cwd()).href]},null,2))"
```

Add the file URL to `plugins` in your OpenCode configuration environment's `cli.json`, keeping existing entries. Use the **package directory**, not `dist/tui.js`, then restart OpenCode. Remove the entry to disable OCCO.

</details>

---

<p align="center">
  <a href="docs/usage.md">Usage details</a> · <a href="CHANGELOG.md">Changelog</a> · <a href="CONTRIBUTING.md">Contributing</a> · <a href="VALIDATION.md">Tests and limitations</a><br>
  <a href="https://github.com/lyl-build/occo/blob/v0.3.1/docs/brand/README.md">Brand assets</a> · <a href="LICENSE">MIT License</a> · <a href="THIRD_PARTY_NOTICES.md">Third-party notices</a>
</p>
