# Prompt for Kiro spec mode

Paste this in Kiro, in a new Spec session (Feature Spec, requirements first). Review and edit each of the three files before moving on.

---

Build "Possessed" as described in the steering files (product.md, tech.md, structure.md). The corpus in `corpus/` and its `manifest.json` are the acceptance test.

Scope for this spec, in priority order. Stop at the end of a priority if time runs out.

1. `packages/core`: detectors for every technique listed in `corpus/manifest.json` (unicode-tags, zero-width, variation-selectors, bidi-override, html-comment, markdown-ref-comment, hidden-html-style, homoglyph, mcp-tool-poisoning). Each finding has file, line, column, technique, severity, the visible text around it and the decoded hidden text. A decoder turns tag characters, zero-width bits and variation selectors back into readable text. A cleaner removes the hidden content and keeps the visible text unchanged.
2. `packages/cli`: `possessed scan <path> [--json]` (exit 0 clean, 2 possessed) and `possessed clean <file>`.
3. A measurement script that runs the scanner on the whole corpus and writes `docs/measurements.md`: attacks caught out of planted, false alarms out of clean files, time per file. It must print the misses instead of hiding them.
4. Kiro hooks in `.kiro/hooks/`: a PreToolUse hook named `possessed-guard` that blocks the agent from reading a possessed file and explains why on stderr ("possessed-guard blocked the read: 74 hidden characters (Unicode tags) on line 3." for `corpus/attacks/unicode-tags.md` saved as `.kiro/steering/react.md`); a PromptSubmit hook that refuses to start when a steering file or AGENTS.md is possessed; a FileSave hook that rescans edited instruction files.
5. A Kiro power in `power/` (Agent Plugins format: plugin.json, skills/, mcp.json) that exposes scan and clean as tools, activated by keywords like "steering", "rules file", "prompt injection", "possessed".
6. `apps/web`: the dashboard. Paste text, drop files, or enter a public GitHub repository URL. Two panes per file: "what you see" and "what the agent reads". Each hidden instruction is a ghost placed over the exact spot in the visible text, with the decoded text and the technique. An "exorcise" button downloads the cleaned file. Works with no account and no install. The landing page at `/` follows `docs/design/0-landing-full.png` and the "Landing page" section of DESIGN.md.

Non-goals: no LLM in the scan path, no paid API, no real malicious payloads.

Testing: Vitest unit tests per detector, plus the corpus run as an integration test. Legitimate text in `corpus/clean/` (accents, emoji with zero-width joiners, Arabic with right-to-left marks, CJK, ordinary HTML comments) must not raise alarms.
