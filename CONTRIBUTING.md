# Contributing

Use Bun 1.4.3 and the pinned OpenCode 2.3.0 / OpenTUI 0.8.4 baseline. Keep fixes within the plugin; do not introduce a host fork or a compatibility layer for older APIs.

## Set up and check a change

From the repository root:

```sh
bun install --frozen-lockfile
cd packages/occo
bun test
bun typecheck
bun run build
```

Run tests and type checking from `packages/occo`, not the repository root. For input, rendering, storage, or lifecycle changes, also run `bun run test:host` with official OpenCode 2.3.0 available. See [VALIDATION.md](VALIDATION.md) for setup and coverage.

Work on a short-lived branch from `main`. A pull request should explain the user-visible problem, the change, and how it was tested. Include a minimal reproduction for bug fixes. Use synthetic prompt text in fixtures; remove private paths, credentials, and conversation content from reports and screenshots.

## Code boundaries

- `composer.ts` is the only production module that writes to the native prompt. Preserve native undo, attachment marks, and stale-draft protection.
- `library.ts` is the only production module that changes persistent prompt-library state. Keep conflict checks and failure recovery intact.
- `extract.ts` walks Marked nodes into plain strings for readable prose, table cells, code, and literal HTML. Display metadata does not belong in extraction.
- `search.ts` prepares Unicode search projections, ranks matches, and creates completion edits; query evaluation stays in memory. Completion edits are the single source of preview and insertion text.
- `history.ts` loads all message pages for the active session and combines them with live transcript updates, owns loading/failure/retry state, and cancels outdated requests.
- `suggestions.tsx` owns display-row folding, timestamps, its eight-row viewport, theme-derived stripes and the one-row footer. The viewport measures preview heights only. The menu paints a surface lifted off the dialog base, a stripe, a selection tinted toward the focus color, a rail anchored above the stripe, and a contrast-adjusted highlight, all derived by `suggestionPalette` from the dialog background, focus color and `themeMode` (never from text colors), so themes whose surfaces share one color still get distinct tones and a visible rail. The rail runs down every row, the filler and the footer into the prompt's own bar, turning to the focus color beside the selection; it lives in row padding so mouse selection still reaches the row. First display lines use the normal text color, lines after a hard break are muted (blended toward the text color when selected) and hits are bold in the highlight color. The footer layout is pure; rendering owns colors and action handlers. `library-dialog.tsx` owns library interfaces; its custom preview and form mirror the host's default dialog chrome (plain title with `esc`, 4-column inset, raised footer band with the primary action on the right). `tui.tsx` registers and disposes them.

Candidate rows place the rail, one gap column, the two-column emoji and preview text in that order. Only the timestamp has a one-column left margin; the footer and empty state align with the emoji. User-visible text lives in `copy.ts`; the **OCCO** name appears only as the palette group, dialog-title prefix and toast title, and colors always come from the active theme.

Prefer inferred types, early returns, and small functions with clear responsibilities. Avoid `any`, unnecessary destructuring, and single-use abstractions. Comment on non-obvious host constraints rather than restating code. Test the implementation using real OpenTUI components where practical.

## Prepare release artifacts

Package READMEs (English and Simplified Chinese) are generated from the root READMEs by `bun run readme`, which points their images at the release tag on GitHub; never edit them directly. Keep the root and package copies of both usage guides, CHANGELOG, CONTRIBUTING, VALIDATION, LICENSE, and THIRD_PARTY_NOTICES identical. Screenshots and brand assets live only in the root `docs/` directory and are not shipped in the npm package. Update both languages when behavior or installation instructions change. Update `release-files.json` when adding public files.

From `packages/occo`:

```sh
bun run pack
bun run release:source
```

The first command builds the installable archive. The second checks its inventory and its 300 KB size budget, scans release contents for local paths, common credential formats, and non-default package registries, checks documentation copies and generated package READMEs, and creates a source archive using the explicit file list. Both archives are written to `artifacts/`. Review their contents before publishing; automated checks cannot identify every kind of sensitive information.

Retain the MIT license and third-party notices in every distribution.

## Releasing

Publishing to npm is automated by the `Release` GitHub Actions workflow, which runs when a tag matching `v*` is pushed:

1. Move the changes under a dated heading in `CHANGELOG.md` (both copies). Update `version` in `packages/occo/package.json` and the archive name in both README languages, run `bun run readme` so package README image URLs point at the new tag, run the checks above plus `bun run pack` and `bun run release:source`, and fast-forward `main`.
2. Tag the release commit as `vX.Y.Z` matching the package version and push the tag.
3. CI reruns the gates on the tagged commit, verifies the tag matches the package version, and publishes to npm with provenance using the `NPM_TOKEN` repository secret (a granular npm access token).

The archives in `artifacts/` are local validation copies; npm receives a fresh pack built by CI from the tagged commit.

## Refresh the README screenshots

On Windows (with Windows Terminal and its PowerShell profile) or Linux on X11 (with WezTerm, `xwininfo`, and `xwd`), with official OpenCode 2.3.0+ on PATH (or its executable path in `OPENCODE_BIN`), run from `packages/occo`:

```sh
bun run screenshots
```

On Windows, the command opens a separate Windows Terminal window with `pwsh.exe` using the `PowerShell` profile by default (override with `OCCO_TERMINAL_PROFILE`). On Linux, it launches an isolated WezTerm process (`OCCO_WEZTERM_BIN` to override) with a unique X11 `WM_CLASS`, disables the tab bar, sends input directly to that pane via `wezterm cli send-text`, and captures the X11 client window content via `xwd`. On both platforms, the window keeps its default startup size, font and zoom; the script does not resize, maximize or position it, and needs no reference window. It records the actual viewport and pixel dimensions, and stops if layout metrics drift between scenes.

On Windows, keep the demonstration window in the foreground while the command types into it. Only native window chrome, such as the title bar, is excluded. PNG files retain the original pixel dimensions and DPI metadata. Text is not redrawn, and the OpenCode layout is not cropped or rearranged.

Each run uses a fresh configuration and data directory under `tmp/occo-readme-*`. It creates English and Chinese examples with three suggestions each: `file:line` locations from a review table in the conversation, and saved code-review prompts with one-, two- and folded three-row previews, followed by a `boom` rewrite of a flaky-test draft. It checks source visibility, automatic menu opening and insertion without sending, then copies the images to the root `docs/` directory (pass `--no-copy` to `node script/integration.cjs --screenshots --no-copy` to inspect captures without overwriting `docs/`). It does not press F12 or change the clipboard, and closes the demonstration window when the run ends. Normal host tests keep their existing fixtures and directories.

Review all four images before packaging, including the full interface and any visible paths. Runtime files and window measurements stay in the temporary directory.

### Frame the existing captures

`bun run screenshots` also creates framed display copies. To refresh only the frames without opening a terminal (cross-platform), run `bun run screenshots:frame` from `packages/occo`.

The frame uses an 80px transparent margin, 10px padding, a 24px corner radius and a `#15181D` shell. A 2px white outline at 15% opacity and a 1px black inner line at 30% opacity define its edges. Two black shadows provide depth: a 16% ambient shadow offset 16px down with three 14px-radius box-blur passes, and a 12% contact shadow offset 4px down with three 3px-radius passes. Each pass blurs both axes. All measurements refer to the original image pixels.

The generator copies the original screenshot at its native size without clipping its corners. It checks every decoded pixel in the copied region, shadow falloff and transparent canvas edges. Review the results on light and dark backgrounds at full size and around 900px display width. To check existing display copies without rewriting them, run `bun script/frame-screenshots.ts --check`.

The README shows the framed scenes as one looping animation per language (`docs/demo-en.png`, `docs/demo-zh.png`, APNG) and links each feature to its framed still. `bun run demo` (also run by `bun run screenshots:frame`) composites a caption pill—step dots plus a localized caption, outlined from JetBrains Mono and Noto Sans SC—into the frame's transparent top margin, and asserts that no screenshot pixel changes. Scenes play for 3, 3, 3 and 4.5 seconds and loop forever. `bun script/demo.ts --check` (run in CI) decodes the committed animations and compares frame pixels, delays and chunk structure with a fresh render, so it is independent of zlib output differences across platforms. Keep the framed and original PNGs in the source archive; the npm package ships no images.

## Brand assets

Every file in `docs/brand` is generated by `script/brand.ts` from JetBrains Mono outlines and shared geometry. Edit the script, never the files, then run `bun run brand` from `packages/occo`. The script enforces WCAG contrast for every color pair it uses; `bun script/brand.ts --check` (run in CI) fails when a committed asset differs from the generator output. See [docs/brand/README.md](docs/brand/README.md) for usage rules.
