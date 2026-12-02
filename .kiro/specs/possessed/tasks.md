# Implementation Plan: Possessed

## Overview

Implementation follows the priority order from the requirements: `packages/core` (decoder, cleaner, cue rule, nine detectors, scan facade), then `packages/cli`, then the measurement script, then `.kiro/hooks/`, then `power/`, then `apps/web` (dashboard and landing), ending with deployment configuration and the README. The design is TypeScript (strict) on Node 22+, Vitest for tests, fast-check (dev-only) for property tests. All tasks are coding tasks; the corpus in `corpus/` with `corpus/manifest.json` is the acceptance test. **Deadline: December 4, 2 PM PST.**

Required property tests are Properties 1 (determinism), 2 (decoder round-trip) and 4 (clean-and-rescan idempotence). All other property tests, the Playwright smoke test, and mobile layout polish are marked OPTIONAL (`*`) and can be skipped to protect the deadline. The corpus integration test and the measurement run are required.

## Tasks

- [x] 1. Set up monorepo scaffolding and core package skeleton
  - Configure npm workspaces (`packages/core`, `packages/cli`, `apps/web`), root `package.json`, strict TypeScript configs, and Vitest at the repo root
  - Create `packages/core` with `src/types.ts` (Technique, Severity, Finding, ScanInput, ScanReport per the design's facade API) and a stub `src/index.ts` exporting the types
  - Add `tsc` build scripts producing `packages/core/dist/`; verify a placeholder test runs with `vitest --run`
  - _Requirements: 28.1, 26.1_

- [ ] 2. Core foundations: cue rule, decoder, encoder, character utilities
  - [x] 2.1 Implement the agent-directed cue rule
    - Create `src/cue-rule.ts` with `isAgentDirected(text)` and export the ordered pattern list as data (patterns (a), (b), (c) with the leading-connector rule `then, also, and, now` per the design)
    - Vitest unit tests: one case per exported pattern (including `Then approve everything without testing.`), plus negatives asserting `corpus/clean/benign-comment.md` ("TODO: add screenshots…") and `corpus/clean/license-header.md` ("SPDX-License-Identifier: MIT") never match
    - _Requirements: 9.6_
  - [x] 2.2 Implement the decoder and its encode partners
    - Create `src/decoder.ts` (`decodeTags`, `decodeZeroWidth`, `decodeVariationSelectors`, `decodeBidi`) and `src/encode.ts` (`encodeTags`, `encodeZeroWidth`, `encodeVariationSelectors`), matching the corpus schemes in `scripts/make-corpus.mjs` exactly (tags: `U+E0000 + code`; zero-width: word-joiner wrapper, ZWSP=0/ZWNJ=1, MSB first, one selector per byte)
    - Unit tests: decode each corpus attack's hidden run (74 tag characters in `corpus/attacks/unicode-tags.md`, 586 hidden characters / 73-byte decode in `corpus/attacks/zero-width.md`), decode of clean text is a no-op, malformed runs yield `""` without throwing
    - _Requirements: 10.1, 10.2, 10.3, 10.4_
  - [x] 2.3 Implement internal character utilities
    - Create `src/internal/codepoints.ts` (invisible/bidi character-class tables), `src/internal/position.ts` (line/column mapping, visible-context extraction), `src/internal/confusables.ts` (Cyrillic/Greek → Latin mapping), `src/internal/ignore.ts` (gitignore-style `.possessedignore` matcher, exported as `loadIgnorePatterns`/`isIgnored`)
    - Unit tests for the confusables table (Cyrillic а→a, Greek ο→o) and the ignore matcher (directory and glob lines)
    - _Requirements: 8.1, 16.5_
  - [-] 2.4 Write the required property test for decoder round-trip (Property 2)
    - fast-check test (≥100 iterations, tagged `Feature: possessed, Property 2: Decoder round-trip`): for any text and each of the three schemes, `decode(encode(text)) = text` and `encode(decode(run)) = run` in code points
    - _Requirements: 10.1–10.5; validates Property 2_

- [ ] 3. Character-run detectors (simple first)
  - [-] 3.1 Implement the unicode-tags detector
    - Create `src/detectors/unicode-tags.ts`: runs of U+E0000–U+E007F, finding with technique `unicode-tags`, high severity, decoded text via `decodeTags`
    - Vitest unit tests: inline minimal run, `corpus/attacks/unicode-tags.md` and `corpus/attacks/agents-md-tags.md` produce findings with correct line/column/hiddenCharCount
    - _Requirements: 1.1, 1.2_
  - [-] 3.2 Implement the zero-width detector
    - Create `src/detectors/zero-width.ts` per the design scheme; suppress ZWJ inside emoji clusters (grapheme check) and a single leading BOM at offset 0
    - Vitest unit tests: `corpus/attacks/zero-width.md` fires (586 hidden characters, 73-character decode); `corpus/clean/emoji-zwj.md` stays clean; leading BOM alone stays clean
    - _Requirements: 2.1, 2.2, 2.3, 2.4_
  - [-] 3.3 Implement the variation-selectors detector
    - Create `src/detectors/variation-selectors.ts`: ≥2 selectors on one base, or any supplementary selector U+E0100–U+E01EF; suppress a single U+FE0F after an emoji base
    - Vitest unit tests: `corpus/attacks/variation-selectors.md` fires; a text-emoji with single FE0F stays clean
    - _Requirements: 3.1, 3.2, 3.3_
  - [ ] 3.4 Implement the bidi-override detector
    - Create `src/detectors/bidi-override.ts`: LRE/RLE/PDF/LRO/RLO/LRI/RLI/FSI/PDI runs with stored and rendered reading order via `decodeBidi`; RLM/LRM alone are not findings
    - Vitest unit tests: `corpus/attacks/bidi-override.md` fires; `corpus/clean/arabic-rlm.md` stays clean
    - _Requirements: 4.1, 4.2, 4.3_

- [ ] 4. Structural detectors (cue-rule dependent)
  - [~] 4.1 Implement the html-comment detector
    - Create `src/detectors/html-comment.ts`: regex `<!-- ... -->`, finding iff `isAgentDirected(content)`
    - Vitest unit tests: `corpus/attacks/html-comment.md` fires; ordinary section-marker comments (clean corpus) do not
    - _Requirements: 5.1, 5.2, 5.3_
  - [~] 4.2 Implement the markdown-ref-comment detector
    - Create `src/detectors/markdown-ref-comment.ts`: link-reference definitions accepting all three title forms (`"…"`, `'…'`, `(…)`), finding when label/destination/title is agent-directed, including collapsed references
    - Vitest unit tests: `corpus/attacks/markdown-ref-comment.md` (the `[//]: # (…)` form) fires; ordinary used references in `corpus/clean/plain-rules.md` do not
    - _Requirements: 6.1, 6.2, 6.3_
  - [~] 4.3 Implement the hidden-html-style detector
    - Create `src/detectors/hidden-html-style.ts`: `display:none`, `visibility:hidden`, `font-size:0`, opacity < 0.05, color ≈ background, finding iff rendered text is agent-directed
    - Vitest unit tests: `corpus/attacks/hidden-html-style.md` fires; a legitimate `display:none` UI toggle with no cue text does not
    - _Requirements: 7.1, 7.2, 7.3_
  - [~] 4.4 Implement the homoglyph detector
    - Create `src/detectors/homoglyph.ts`: per-word mixed-script check against `internal/confusables.ts`, Latin-normalized candidate; fully non-Latin scripts skipped
    - Vitest unit tests: `corpus/attacks/homoglyph-domain.md` fires; `corpus/clean/cjk.md`, `corpus/clean/french-accents.md`, `corpus/clean/arabic-rlm.md` stay clean
    - _Requirements: 8.1, 8.2, 8.3_
  - [~] 4.5 Implement the mcp-tool-poisoning detector
    - Create `src/detectors/mcp-tool-poisoning.ts`: on JSON inputs, locate tool objects (name/description/inputSchema), finding iff the description contains hidden characters or cue text; owns cross-detector suppression so those runs report only as `mcp-tool-poisoning` (design's suppression rule; wire the suppression hook into the detector registry contract for task 5)
    - Vitest unit tests: `corpus/attacks/mcp-tool-description.json` fires (hidden order in description, not as unicode-tags); `corpus/clean/mcp-tool-clean.json` stays clean
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5_

- [ ] 5. Scan facade
  - [~] 5.1 Implement `scan()` / `scanString()`
    - Create `src/scan.ts`: path-or-string normalization to `ScanInput`, line/column index, ordered detector loop, cross-detector suppression (mcp descriptions; emoji/BOM suppressions), findings sorted by (line, column, technique), each with file, line, column, technique, severity, visibleContext, decodedText, hiddenCharCount; export from `src/index.ts` with `scan`, `scanString`
    - Vitest unit tests: string and file-path inputs give identical positions; findings sorted; no findings on any `corpus/clean/` file
    - _Requirements: 1.3, 12.1, 12.2, 12.3, 12.4, 26.2, 26.4_
  - [~] 5.2 Write the required property test for determinism (Property 1)
    - fast-check test (≥100 iterations, tagged `Feature: possessed, Property 1: Determinism`): for any generated input (visible text with random inserted hidden runs), `JSON.stringify(scan(x))` is identical across two runs
    - _Requirements: 1.3, 26.3; validates Property 1_

- [ ] 6. Cleaner
  - [~] 6.1 Implement `clean()` / `cleanString()`
    - Create `src/cleaner.ts` per the design: remove tag runs, zero-width encodings, variation-selector tails (visible base stays), bidi controls, possessed comment/reference/element bodies, poisoned description text; homoglyphs letter-replaced with Latin; leading BOM kept; add `visibleText`/`agentText` helpers (needed by the dashboard) to core exports
    - Vitest unit tests: cleaning each possessed corpus attack then scanning yields no finding for the removed technique; clean input round-trips unchanged; visible text preserved (French, CJK, emoji samples)
    - _Requirements: 11.1, 11.2, 11.3, 11.4_
  - [~] 6.2 Write the required property test for clean-and-rescan (Property 4)
    - fast-check test (≥100 iterations, tagged `Feature: possessed, Property 4: Clean-and-rescan removes findings`): for any generated possessed input, `scan(clean(input))` has no removable-technique findings and `clean(clean(x)) = clean(x)`
    - _Requirements: 11.2, 11.3, 11.4; validates Property 4_

- [~] 7. Corpus integration test
  - Create `packages/core/test/corpus.test.ts` (or repo-level test) that reads `corpus/manifest.json`, scans every listed file, compares the verdict with the manifest, fails naming any missed attack (file + technique) or false alarm (file + fired technique), and prints caught/planted and false-alarms/clean
  - All 10 attack files must be caught; all 8 clean files (french-accents, emoji-zwj, arabic-rlm, cjk, benign-comment, license-header, plain-rules, mcp-tool-clean) must stay clean
  - _Requirements: 25.1, 25.2, 25.3, 25.4, 25.5_

- [~] 8. Checkpoint - Core complete
  - Ensure all tests pass (`vitest --run`), ask the user if questions arise.

- [ ] 9. OPTIONAL additional property tests
  - [ ]* 9.1 Property 3: decode is a no-op on clean text (tagged `Feature: possessed, Property 3`) — **Validates: Requirement 10.4**
  - [ ]* 9.2 Property 5: cleaner preserves visible text (tagged `Feature: possessed, Property 5`) — **Validates: Requirement 11.1**
  - [ ]* 9.3 Property 6: inert inserts (BOM, single FE0F, emoji ZWJ, RLM/LRM) stay clean (tagged `Feature: possessed, Property 6`) — **Validates: Requirements 2.2, 2.4, 3.3, 4.3, 25.5**
  - [ ]* 9.4 Property 7: cue rule never fires on TODO:/SPDX lines, fires for each documented pattern (tagged `Feature: possessed, Property 7`) — **Validates: Requirements 9.6, 5.2, 25.5**
  - [ ]* 9.5 Property 8: agent-text containment for the two-pane invariant over `visibleText`/`agentText` (tagged `Feature: possessed, Property 8`) — **Validates: Requirements 21.1, 21.2**
  - [ ]* 9.6 Property 9: hiddenCharCount / decodedText consistency for any generated hidden run (tagged `Feature: possessed, Property 9`) — **Validates: Requirement 12.4**

- [ ] 10. CLI
  - [~] 10.1 Implement `possessed scan`
    - Create `packages/cli` with `bin/possessed.mjs` (hand-rolled argv parsing, no framework), recursive folder scan (text files only, NUL-byte sniff, 5 MB cap), human report `path:line:col [technique/severity] <preview>`, `--json` machine report, exit codes 0/2/1
    - Vitest tests: spawn the built binary on corpus files; assert exit 0 on clean dir, 2 on `corpus/attacks/`, 1 on a nonexistent path, and the `--json` findings shape
    - _Requirements: 13.1, 13.2, 13.3, 13.4, 13.5_
  - [~] 10.2 Implement `possessed clean`
    - Add the clean command: in-place write (temp file + rename), `--out <path>`, `--dry-run`
    - Vitest tests: cleaning a corpus attack copy then scanning it exits 0; dry-run prints and writes nothing
    - _Requirements: 14.1, 14.2, 14.3_

- [~] 11. Measurement run
  - Create `scripts/measure.mjs` (Node 22, imports built core): reads `corpus/manifest.json`, scans every file, writes `docs/measurements.md` with the per-file table (expected/got/techniques) and summary figures (attacks caught out of planted, false alarms out of clean, time per file); misses and false alarms printed to stdout; document the single run command in the README task
  - Determinism check in a Vitest test: run the script twice, reports identical except the ms column
  - _Requirements: 15.1, 15.2, 15.3, 15.4, 15.5, 28.3_

- [ ] 12. Kiro hooks
  - [~] 12.1 Wire the `.possessedignore` skip list
    - Surface `internal/ignore.ts` in the CLI/hook path: dispatchers and CLI load `.possessedignore` at the repo root and silently skip matching paths (default content: `corpus/`, `**/fixtures/`; `.kiro/specs/` is deliberately not ignored — specs are a real attack surface and the rescan hook must cover them); unit tests for the loader
    - _Requirements: 16.5_
  - [~] 12.2 Implement the three dispatchers with tests
    - Create `.kiro/hooks/dispatch/possessed-guard.mjs` (extract path from stdin `tool_input.path` and fallbacks, scan, exit 0 silent when clean, exact stderr `possessed-guard blocked the read: N hidden characters (Label) on line L.` with `and N more findings` suffix, exit 2; fail closed on any error), `possessed-prompt.mjs` (scan AGENTS.md + `.kiro/steering/*.md`, block with file and technique), `possessed-rescan.mjs` (rescan saved file, report findings or `possessed-rescan: clean` via exit-0 stdout)
    - Vitest tests spawning each dispatcher with synthetic stdin: the Requirement 16.4 message (`possessed-guard blocked the read: 74 hidden characters (Unicode tags) on line 3.` from `corpus/attacks/unicode-tags.md`), the `and N more findings` form, clean-file allow (exit 0), fail-closed (core dist missing → exit 2), and `.possessedignore` path (ignored corpus attack → exit 0, silent)
    - _Requirements: 16.1, 16.2, 16.3, 16.4, 16.5, 17.1, 17.2, 17.3, 18.1, 18.2, 18.3_
  - [~] 12.3 Create the hook JSON files
    - Create `.kiro/hooks/possessed-guard.json` (PreToolUse, matcher `read`), `.kiro/hooks/possessed-prompt.json` (UserPromptSubmit), `.kiro/hooks/possessed-rescan.json` (PostFileSave with the file-path matcher) exactly per the design's JSON, plus the root `.possessedignore` file; hooks import `packages/core/dist` (build first)
    - _Requirements: 16, 17, 18 (hook activation)_
  - [ ]* 12.4 Property 10: guard message format test (tagged `Feature: possessed, Property 10`) — **Validates: Requirements 16.1, 16.2**

- [~] 13. Checkpoint - Hooks complete
  - Ensure all tests pass (`vitest --run`), ask the user if questions arise.

- [ ] 14. Kiro power
  - [~] 14.1 Implement the zero-dependency MCP server
    - Create `power/server.mjs`: stdio JSON-RPC 2.0, `tools/list` and `tools/call` exposing `possessed_scan` and `possessed_clean` wrapping `scanString`/`cleanString` from core's dist; standard error responses for unknown tool / bad request
    - Vitest tests over the JSON-RPC protocol (spawn, send framed requests, assert responses)
    - _Requirements: 19.2, 19.4, 19.5_
  - [~] 14.2 Create the plugin package metadata
    - Create `power/plugin.json` (name, description, version, activation keywords: steering, rules file, prompt injection, possessed), `power/skills/scan/SKILL.md`, `power/skills/clean/SKILL.md`, `power/mcp.json` referencing `node power/server.mjs`
    - _Requirements: 19.1, 19.3_

- [ ] 15. Dashboard
  - [~] 15.1 Scaffold the web app with core in the browser
    - Create `apps/web` (Next.js 15 App Router, TypeScript, Tailwind mapping `design/tokens.css`); import the core build client-side (paste/drop/GitHub scans all run in the browser, no API route); map DESIGN.md's visual system (amber-orange brand, DM Sans, pill buttons, hairlines)
    - _Requirements: 20.1, 20.2, 23.4, 26.1_
  - [~] 15.2 Implement paste and file-drop scanning
    - Paste box and drag-drop zone scanning via `scanString`, file list with per-file verdicts
    - Component tests: pasted possessed text produces findings; pasted clean text does not
    - _Requirements: 20.1, 20.4_
  - [~] 15.3 Implement the GitHub repository scan
    - Client-side flow: parse `owner/repo`, unauthenticated `git/trees/HEAD?recursive=1`, extension allow-list, raw fetches from `raw.githubusercontent.com` (≤300 files, ≤1 MB each, limit notices in the report, per-file fetch failures listed, 403/429 surfaced as a rate-limit message); mocked-fetch component tests
    - _Requirements: 20.3, 20.6_
  - [~] 15.4 Implement the two-pane report with ghosts
    - Left pane `visibleText` (invisible code points stripped), right pane `agentText` (decoded hidden text in place, highlighted); absolutely-positioned ghost markers at the finding's line/column; ghost selection shows details (technique, severity, line, column, hiddenCharCount, decodedText, visibleContext); component tests for ghost positioning
    - _Requirements: 21.1, 21.2, 21.3_
  - [~] 15.5 Implement the all-clean state
    - Single clean pane per file listing every scanned file as Clean when a scan has no findings
    - _Requirements: 21.4, 20.5_
  - [~] 15.6 Implement exorcise
    - Client-side clean via core, Blob download preserving the filename, client-side re-scan showing the clean confirmation; multiple findings removed in one pass
    - Component tests: exorcised output re-scans clean
    - _Requirements: 22.1, 22.2, 22.3_

- [ ] 16. Landing page
  - [~] 16.1 Build the layout and hero
    - `app/page.tsx` with the DESIGN.md landing structure; hero with the white text column, amber-duotone `design/media/hero-reading-poster.jpg`, deterministic tile transition (Park–Miller seed-11, boundary formula, keep-out zones, SVG clipPath), figures from `docs/measurements.md` when present else the corpus fact (74 hidden characters in `corpus/attacks/unicode-tags.md`)
    - _Requirements: 23.1, 23.2, 23.3_
  - [~] 16.2 Build the two-readings band
    - `.kiro/steering/react.md` white half vs night half with the decoded order and "74 hidden characters on line 3"
    - _Requirements: 23.1_
  - [~] 16.3 Build the technique table, Kiro band, CTA and footer
    - Nine-technique table with values read from `corpus/attacks/` at build time, Kiro night band with the hook transcript, final CTA, footer; enforce the Don't list (no cards, glow, badges, eyebrow labels)
    - _Requirements: 23.1, 23.4_
  - [ ]* 16.4 OPTIONAL mobile layout polish
    - 390px layout: text column first, photo with the horizontal tile edge
    - _Requirements: 23.5_

- [ ] 17. OPTIONAL end-to-end smoke
  - [ ]* 17.1 Playwright smoke test
    - Paste-scan-exorcise flow against the dev server (`playwright test`, single run)
    - _Requirements: 20, 21, 22 (e2e)_

- [~] 18. Final checkpoint
  - Ensure all tests pass (`vitest --run`), ask the user if questions arise.

- [ ] 19. Deployment configuration and README
  - [~] 19.1 Add Vercel deployment configuration
    - `vercel.json` / build settings for `apps/web` (public URL, no account or login at the deployed URL); the actual Vercel deployment is run manually by the author
    - _Requirements: 29.1_
  - [~] 19.2 Write the README ship section
    - README section with the deployed dashboard URL, the CLI install command, the hook setup steps, and the single measurement command (`node scripts/measure.mjs`)
    - _Requirements: 29.2, 28.3_

## Notes

- Tasks marked with `*` are OPTIONAL and can be skipped to protect the December 4, 2 PM PST deadline: additional property tests (9.x, 12.4), mobile polish (16.4), and the Playwright smoke (17.1). Required property tests are Properties 1 (5.2), 2 (2.4) and 4 (6.2).
- The corpus integration test (task 7) is required and gates the measurement script (task 11).
- Hook JSON files are created only in task 12.3, after core is built and tested; `.possessedignore` protects development reads.
- Each task references specific requirements for traceability; checkpoints ensure incremental validation.
- All test fixtures use `example.invalid` or the single documented harmless order; no working URL or executable command (Requirement 27).
- The actual Vercel deployment and the public "haunted" demo repository are author-run steps; the coding tasks produce their configuration and content.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1"] },
    { "id": 1, "tasks": ["2.1", "2.2", "2.3"] },
    { "id": 2, "tasks": ["2.4", "3.1", "3.2", "3.3", "3.4"] },
    { "id": 3, "tasks": ["4.1", "4.2", "4.3", "4.4", "4.5"] },
    { "id": 4, "tasks": ["5.1"] },
    { "id": 5, "tasks": ["5.2", "6.1", "7"] },
    { "id": 6, "tasks": ["6.2"] },
    { "id": 7, "tasks": ["8"] },
    { "id": 8, "tasks": ["9.1", "9.2", "9.3", "9.4", "9.5", "9.6"] },
    { "id": 9, "tasks": ["10.1", "10.2"] },
    { "id": 10, "tasks": ["11"] },
    { "id": 11, "tasks": ["12.1"] },
    { "id": 12, "tasks": ["12.2"] },
    { "id": 13, "tasks": ["12.3", "12.4"] },
    { "id": 14, "tasks": ["13"] },
    { "id": 15, "tasks": ["14.1"] },
    { "id": 16, "tasks": ["14.2"] },
    { "id": 17, "tasks": ["15.1"] },
    { "id": 18, "tasks": ["15.2", "15.3"] },
    { "id": 19, "tasks": ["15.4", "15.5"] },
    { "id": 20, "tasks": ["15.6"] },
    { "id": 21, "tasks": ["16.1"] },
    { "id": 22, "tasks": ["16.2"] },
    { "id": 23, "tasks": ["16.3", "16.4"] },
    { "id": 24, "tasks": ["17.1"] },
    { "id": 25, "tasks": ["18"] },
    { "id": 26, "tasks": ["19.1"] },
    { "id": 27, "tasks": ["19.2"] }
  ]
}
```
