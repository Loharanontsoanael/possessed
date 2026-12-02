---
inclusion: always
---

# Product: Possessed

Possessed finds instructions hidden from people but read by AI coding agents, before the agent acts on them.

## The problem

AI coding agents read steering files, specs, READMEs, AGENTS.md and MCP tool descriptions as instructions. An attacker can hide extra instructions in those files: invisible Unicode tag characters, zero-width characters, bidirectional overrides, HTML or Markdown comments, look-alike characters. A person reviewing the file sees nothing unusual. The agent reads and follows the hidden text. This is the "Rules File Backdoor" attack published by Pillar Security in March 2025.

## Users

Developers who use AI coding agents (Kiro first), and teams that accept pull requests touching agent instruction files.

## What it does

1. Scans a file, a folder or a public GitHub repository.
2. Shows two views of each file: what a person sees, and what the agent reads.
3. Marks every hidden instruction as a "ghost" over the visible text, with its exact position, its type and the decoded hidden text.
4. Blocks Kiro from reading a possessed file (hook) and offers a cleaned copy ("exorcise").

## Hackathon

Kiroween 2026, category Costume Contest. The haunted interface must serve the function: ghosts are the findings.

## Success measure

Every claim is backed by a measured run on the corpus in `corpus/`: attacks caught out of attacks planted, false alarms on clean files, time per file. Failures are published, not hidden.
