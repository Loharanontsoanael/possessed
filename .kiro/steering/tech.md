---
inclusion: always
---

# Technology

- Language: TypeScript (strict), Node.js 22 or newer.
- Core: `packages/core`, a dependency-free scanner library. Detection is deterministic code, no LLM call in the scan path, so results are reproducible and free.
- CLI: `packages/cli`, `possessed scan <path>` and `possessed clean <file>`. Exit code 0 = clean, 2 = possessed. Output: human text by default, `--json` for machines.
- Kiro integration: hooks in `.kiro/hooks/` call the CLI; a power in `power/` (Agent Plugins format: `plugin.json`, `skills/`, optional `mcp.json`).
- Dashboard: `apps/web`, Next.js, deployed on Vercel free tier. Must work without any install or account for judges.
- Tests: Vitest. The corpus run is a test: it must report caught / planted and false alarms / clean files.

## Constraints

- No paid service, no API key needed to run the scan.
- Never ship a working malicious payload. Demo payloads only point to `example.invalid` or do nothing.
- Keep legitimate non-ASCII text (accents, emoji, CJK, Arabic, Hebrew) from raising false alarms.
