---
inclusion: always
---

# Structure

```
packages/core/     scanner library (detectors, decoder, cleaner)
packages/cli/      command line wrapper around core
power/             Kiro power (Agent Plugins format)
apps/web/          dashboard (Next.js)
corpus/attacks/    planted attack files, one technique per file, harmless payloads
corpus/clean/      legitimate files that must not raise alarms
scripts/           corpus generator and measurement scripts
docs/              writeups, measurements, demo script
DESIGN.md          the Possessed design system (see .kiro/steering/design.md)
docs/design/       reference mockups for the landing page and the app
.kiro/             steering, specs, hooks (keep in git, never in .gitignore)
```

## Conventions

- One detector per hidden-text technique, each with its own unit tests and corpus files.
- A finding always carries: file, line, column, technique, the visible text around it, the decoded hidden text, a severity.
- Comments explain why, not what. Short.
