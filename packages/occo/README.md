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
  Tired of scrolling back to copy a reply? Tired of retyping the same prompts?<br>
  <b>OCCO adds autocomplete to OpenCode, with suggestions from your current conversation and saved prompts.</b>
</p>

## Quick start

```sh
opencode plugin add @lyl-build/occo
```

Restart OpenCode, type a few characters, press <kbd>↓</kbd> to choose a suggestion, then <kbd>Enter</kbd> to insert it.

## 💬 Reuse the conversation

Type a few characters from an earlier reply—even inside a Markdown table—to continue from the match to the end of that sentence or cell fragment. Code completes from the matched character to the end of its block.

[![Typing “Start with this: Add” offers three regression-test suggestions from the conversation table.](docs/conversation-en-framed.png)](docs/conversation-en.png)

## ⭐ Reuse your prompts

Save prompts you reuse often. Next time, type the first few letters to autocomplete the full prompt.

[![Typing “review” offers three saved prompts with single-line, multiline and folded previews.](docs/library-en-framed.png)](docs/library-en.png)

## Why OCCO

- **Enter still sends.** Nothing is selected until you press <kbd>↑</kbd>/<kbd>↓</kbd>, so your usual flow is untouched.
- **Works where you read.** Matches prose, table cells and code blocks across every page of the current session.
- **Easy to undo.** An insertion is one undo step; a replacement is two.
- **Stays local.** Saved prompts never leave your OpenCode configuration; no titles or folders to manage.

## Keys

Type three English letters or two Chinese characters to get suggestions. 💬 completes conversation text from the match; ⭐ inserts a saved prompt in full.

| Action | How |
| --- | --- |
| Choose and insert | <kbd>↑</kbd>/<kbd>↓</kbd>, then <kbd>Enter</kbd> |
| Save the selected suggestion | <kbd>Ctrl</kbd>+<kbd>S</kbd> |
| Close suggestions | <kbd>Esc</kbd> |
| Open or close the menu manually | <kbd>F12</kbd> |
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
