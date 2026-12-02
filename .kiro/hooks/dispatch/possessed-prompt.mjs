#!/usr/bin/env node

/**
 * UserPromptSubmit hook dispatcher: scans steering files before every prompt.
 * Exit 0 = allow, exit 2 = block (possessed steering file found).
 */

import { readFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { resolve, relative, join } from "node:path";

const STEERING_TARGETS = [
  "AGENTS.md",
  ".kiro/steering",
];

function collectFiles(dir) {
  const files = [];
  try {
    for (const entry of readdirSync(dir)) {
      const full = join(dir, entry);
      const st = statSync(full, { throwIfNoEntry: false });
      if (!st) continue;
      if (st.isDirectory()) files.push(...collectFiles(full));
      else if (entry.endsWith(".md")) files.push(full);
    }
  } catch { /* skip unreadable dirs */ }
  return files;
}

async function main() {
  let stdin = "";
  for await (const chunk of process.stdin) stdin += chunk;

  let cwd;
  try {
    cwd = JSON.parse(stdin).cwd || process.cwd();
  } catch {
    cwd = process.cwd();
  }

  const ignoreFile = resolve(cwd, ".possessedignore");
  let ignorePatterns = [];
  let isIgnored = () => false;
  let scanString;

  try {
    const core = await import(resolve(cwd, "packages/core/dist/index.js"));
    scanString = core.scanString;
    if (existsSync(ignoreFile)) {
      ignorePatterns = core.loadIgnorePatterns(readFileSync(ignoreFile, "utf8"));
    }
    isIgnored = (rel) => core.isIgnored(rel, ignorePatterns);
  } catch (e) {
    process.stderr.write(
      `possessed-prompt failed closed: ${e instanceof Error ? e.message : e}\n`,
    );
    process.exit(2);
  }

  const filesToScan = [];
  for (const target of STEERING_TARGETS) {
    const abs = resolve(cwd, target);
    if (!existsSync(abs)) continue;
    const st = statSync(abs);
    if (st.isDirectory()) {
      filesToScan.push(...collectFiles(abs));
    } else {
      filesToScan.push(abs);
    }
  }

  for (const abs of filesToScan) {
    const rel = relative(cwd, abs);
    if (isIgnored(rel)) continue;

    let text;
    try {
      text = readFileSync(abs, "utf8");
    } catch {
      continue;
    }

    const findings = scanString(text, rel);
    if (findings.length > 0) {
      const f = findings[0];
      process.stderr.write(
        `possessed-prompt blocked: ${rel} is possessed (${f.technique} on line ${f.line})\n`,
      );
      process.exit(2);
    }
  }

  process.exit(0);
}

main().catch((e) => {
  process.stderr.write(
    `possessed-prompt failed closed: ${e instanceof Error ? e.message : e}\n`,
  );
  process.exit(2);
});
