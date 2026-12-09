# Usage details

[Back to README](../README.md) · [简体中文](usage.zh-CN.md)

## Suggestions

- Automatic lookup waits 300ms after three English letters or two Chinese characters. It uses contiguous matching and does not open after whitespace. The candidate area uses up to eight display rows, fewer on small screens; each match occupies one to three rows; ↑/↓ reaches all results. Closing the menu or inserting a suggestion pauses automatic suggestions for three seconds. F12 bypasses the pause, works with short or empty queries, and adds fuzzy matching.
- Choose **Disable automatic suggestions** in the command palette for manual-only use. F12 and the library remain available.
- Opening the menu (automatically or with F12) leaves no suggestion selected by default, so pressing Enter closes the menu and sends normally. Press ↓ to select the first match or ↑ to select the last match; stepping past either end returns to the unselected state. Clicking any row of a suggestion selects it without inserting; once selected, Enter inserts and Ctrl+S saves. Moving between candidates keeps the viewport height stable; the footer counts entries, not display rows. Esc closes the menu.
- ⭐ marks saved prompts, which insert their full original text; their preview starts at the beginning of that original text, including Markdown and indentation. 💬 previews exactly the continuation to insert. Ctrl+S saves the full original fragment, not just its matched suffix.
- Conversation prose and table cells complete from the matched character to the end of the current sentence fragment. For example, matching `delete` in `Do not delete the cache.` inserts `delete the cache.` Code and literal HTML complete from the match to the end of the source fragment, without restoring earlier indentation or syntax. Previews wrap to the available width. Up to three display lines are shown in full. Longer previews show the first two lines, then `... ` and the end of the last display line, followed by `(N lines)`. N counts the complete wrapped preview before adding these labels; resizing can change N but never changes the inserted text.
- Completion replaces the matched current word or typed line prefix; an empty query inserts at the cursor. Text outside that range stays intact, including other text to the right of the cursor. A cursor inside a word also replaces the word's remaining suffix.
- Conversation matches are highlighted. Saved originals highlight direct normalized matches only; matches that require stripping Markdown, decoding entities or fuzzy search do not force a highlight into the original text. A longer contiguous phrase ranks above a last-word-only match. Identical resulting drafts appear once, with the saved source preferred. Background data updates preserve your selection (returning to unselected if that entry disappears); changing the query or edit range resets to unselected.
- The menu sits on a surface lifted off the dialog base (+6 lightness points in dark themes, −5.5 in light) so it stands out from the session background without adding extra chrome. A rail runs down the left edge into the prompt's own bar; beside the selected suggestion it takes the theme's focus color. Alternating stripes distinguish adjacent suggestions, and the selection is tinted toward the focus color so it never matches a stripe, even in themes whose surfaces share one color. The first display line of each suggestion uses the normal text color, lines after a hard line break are muted (softened on the selected row for readability), and matched text is bold in a contrast-adjusted focus color. Colors follow the active theme and update when it changes.
- The single footer row shows `↑↓ select` and `esc close` on the left with the match count on the right (when multiple matches exist) while nothing is selected; once an item is selected, it groups `enter insert`, `ctrl+s save` and `esc close` on the left and shows `↑↓ current/total` on the right. Both keys and action labels use lowercase like the native OpenCode status hints. History loading or failure status replaces the counter. A single match needs no counter. Narrow menus first hide the Save hint, then shorten other hints; hidden shortcuts remain active. Labels are omitted as whole items, never split across rows. Switching sources does not add an explanation row.
- Each candidate shows its source time on the first row: message creation time for 💬, last save/edit time for ⭐. Times use the local timezone: `14:32` today, `11-14 14:32` on another day in the same year, or `2025-11-14 14:32` in another year. Short table fragments have no extra context label.
- History appears page by page. The manual menu distinguishes loading, no matches, and failure. After a failure, loaded content and saved prompts remain usable; close and reopen F12 to retry the unfinished loading.
- Native references, slash commands, Shell mode, dialogs, and existing selections take priority over suggestions. occo protects attachment marks when inserting. Native undo and redo each take one step for cursor insertion and two for replacement in OpenTUI 0.8.4.

## Prompt optimization (`boom`)

- Appending a whitespace-separated `boom` (case-insensitive) after non-empty draft text with the cursor at the end prepends three rewrite actions at the top of the suggestion menu: **✨ Clarify & structure**, **🔥 Deeper, not bigger** (from `@felixrieseberg`), and **🚀 Unreal, yet provable** (from `@poteto`), laid out in aligned title, description, and attribution columns (attributions hide automatically on narrow screens). Like ordinary suggestions, nothing is selected until you press ↑/↓, and automatic opening follows the **Disable automatic suggestions** setting (F12 always opens it manually).
- You can also run **Optimize prompt: Clarify & structure**, **Optimize prompt: Deeper, not bigger**, or **Optimize prompt: Unreal, yet provable** directly from the command palette under **OCCO** without typing `boom`.
- Inside a session, optimization calls OpenCode's `session.generate` so it understands conversation context without adding messages to chat history; on the Home screen before a session starts, it falls back to `experimental.generate.text` with the active prompt model.
- While waiting in the preview dialog, press **Esc** to abort the request and keep your original draft intact. Once ready, only the clean rewritten prompt is shown (any internal analysis step in Deeper mode stays hidden). Press **Enter** to replace the composer draft (never auto-sent), **Ctrl+E** to edit inline (**Ctrl+R** replaces, **Esc** returns to preview), **Ctrl+S** to save to the library without closing the dialog, or **Esc** to discard. When a request fails, press **Enter** to retry.
- Collapsed pasted blocks are expanded for the model and replaced on apply (reversible with native undo). Native `@file` and image attachment marks are preserved in a bottom attachment tray without breaking their host bindings.

## Prompt library

Use **Save selection** to save selected prompt text, or **Ctrl+S** in the suggestion menu to save a result. Saving expands collapsed pasted text but excludes files and images. All commands appear under **OCCO** in the command palette, and OCCO notifications carry the same title.

In the library, **Enter** previews the full text, **Ctrl+A** creates a prompt, and **Ctrl+D** asks before deleting it. **Ctrl+E** edits and **Ctrl+R** inserts from either the library or preview. In the save form, **Ctrl+S** saves and **Esc** cancels.

Library rows show the line count of multiline prompts and the last save time on the right. The preview frames the original text with a focus bar and lists its line count, character count and save time. The save form grows with the draft (three to fourteen rows), shows a live line and character count, and places validation messages in the same row. Like native OpenCode dialogs, each dialog shows `esc` in its header and a footer band with the main action on the right.

Saving from the prompt or suggestions returns you directly to the input, with a short saved or duplicate notification. Creating or editing from the library opens the saved text for review. Canceling an edit returns to the view that opened it. Returning to the list restores the selected prompt; its search field resets. After deletion, selection moves to a neighboring prompt.

Library insertion uses the position captured before opening the library, replacing a text selection if present. If the draft or session changes, close the library and reopen it at the intended position.

Library search also supports fuzzy matching. Lists show a readable one-line summary; previews, edits and insertion use the original text. Exact duplicates reuse the existing entry. Legacy records remain usable, but their titles are neither shown nor searched. Without an input target, the library remains available for management but does not offer insertion.

Unsaved changes require confirmation before discarding. Conflicts and failed writes retain your edits in the form. If another terminal changes the same prompt, **Save as new** preserves your version as a separate entry.

## Storage and sharing

OpenCode stores saved prompts and the automatic-suggestions setting locally. They are shared across projects, sessions, and server connections within the same local configuration environment and release channel.

Conversation snippets stay in memory and come from all completed user and assistant messages in the current session. Sending a draft uses your usual OpenCode provider configuration. Do not save credentials or other secrets in the library.

## Build an installable archive

Run `bun run pack` from `packages/occo`. The archive appears in `artifacts/` at the repository root. See [CONTRIBUTING.md](../CONTRIBUTING.md) for release checks.
