# Changelog

All notable changes to OCCO are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses [Semantic Versioning](https://semver.org/).

## [0.3.1] - Unreleased

### Changed

- New brand identity: a ghost-cursor mark (prompt chevron, amber cursor, ghost suggestion), lowercase `occo` wordmark, Paper/Ink/Cursor Amber palette and the tagline “Type less. Prompt better.”
- Restructured English and Simplified Chinese READMEs with a feature summary, compatibility table and changelog links.
- The README states plainly that `boom` sends the draft and session context to the active model; saved prompts stay local.
- The npm package no longer ships screenshots or brand images (the archive drops from about 1 MB to under 200 KB). Package READMEs load images from the release tag on GitHub.

### Added

- `script/brand.ts` generates every brand asset from JetBrains Mono outlines, enforces WCAG contrast, and verifies committed files in CI.
- `script/readme.ts` generates the package READMEs from the root READMEs and verifies them in CI and release checks.
- This changelog.
- README screenshots tell one realistic debugging story: copying `file:line` locations from a review table, reusing code-review prompts, and rewriting a flaky-test draft with `boom`.
- The README Features section shows one looping animation per language instead of four stacked screenshots; `script/demo.ts` builds it from the framed captures and CI verifies it.

## [0.3.0] - 2026-12-09

### Added

- `boom` prompt rewriting: append `boom` to a draft to pick **Clarify & structure**, **Deeper, not bigger** or **Unreal, yet provable**, also available from the command palette.
- Rewrites open in a preview dialog—never auto-sent—with replace, inline edit, save to library and retry. They run through `session.generate`, with a Home-screen fallback, and keep native `@file` and image attachments.

### Changed

- Dialog and suggestion footers use OpenCode's lowercase key and label style.

## [0.2.1] - 2026-11-22

### Changed

- Peer dependencies accept compatible ranges (`@opencode/plugin >=2.3.0 <3`, OpenTUI `>=0.8.4 <1`), so OpenCode's plugin manager can install OCCO next to newer hosts.
- README install sections lead with `opencode plugin add @lyl-build/occo`.

## [0.2.0] - 2026-11-22

### Added

- Suggestions from the whole session: all message pages load with live merge, retry and cancellation.
- Readable extraction of prose, table cells, code and literal HTML fragments, with contiguous and fuzzy ranking and match highlighting.
- Published to npm as `@lyl-build/occo` from a tag-triggered release workflow with provenance.

### Changed

- Redesigned suggestion menu with folded preview rows, timestamps and a one-row footer.
- Release checks reject non-default package registries.

## [0.1.0] - 2026-11-22

### Added

- Initial public release: autocomplete from the current conversation and a local saved-prompt library for the OpenCode 2.3.0 terminal UI.

[0.3.1]: https://github.com/lyl-build/occo/compare/v0.3.0...HEAD
[0.3.0]: https://github.com/lyl-build/occo/compare/v0.2.1...v0.3.0
[0.2.1]: https://github.com/lyl-build/occo/compare/v0.2.0...v0.2.1
[0.2.0]: https://github.com/lyl-build/occo/compare/4655890...v0.2.0
[0.1.0]: https://github.com/lyl-build/occo/commit/4655890
