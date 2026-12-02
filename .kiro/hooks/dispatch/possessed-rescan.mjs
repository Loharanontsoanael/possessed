#!/usr/bin/env node

/**
 * PostFileSave hook dispatcher: re-scans a saved file and reports findings
 * via stdout (injected into the agent's context). Cannot block.
 */

import { readFileSync, existsSync } from "node:fs";
import { resolve, relative } from "node:path";

async function main() {
  let stdin = "";
  for await (const chunk of process.stdin) stdin += chunk;

  let payload;
  try {
    payload = JSON.parse(stdin);
  } catch {
    process.exit(0);
  }

  const cwd = payload.cwd || process.cwd();
  const filePath = payload.tool_input?.path || payload.file_path || payload.path;
  if (!filePath) process.exit(0);

  const abs = resolve(cwd, filePath);
  if (!existsSync(abs)) process.exit(0);

  const ignoreFile = resolve(cwd, ".possessedignore");
  let ignorePatterns = [];
  let scanString;

  try {
    const core = await import(resolve(cwd, "packages/core/dist/index.js"));
    scanString = core.scanString;
    if (existsSync(ignoreFile)) {
      ignorePatterns = core.loadIgnorePatterns(readFileSync(ignoreFile, "utf8"));
    }
    const rel = relative(cwd, abs);
    if (core.isIgnored(rel, ignorePatterns)) process.exit(0);
  } catch {
    process.exit(0);
  }

  let text;
  try {
    text = readFileSync(abs, "utf8");
  } catch {
    process.exit(0);
  }

  const rel = relative(cwd, filePath);
  const findings = scanString(text, rel);

  if (findings.length === 0) process.exit(0);

  const lines = findings.map(
    (f) => `  ${f.file}:${f.line}:${f.column} [${f.technique}] "${f.decodedText.slice(0, 60)}${f.decodedText.length > 60 ? "..." : ""}"`,
  );
  process.stdout.write(
    `⚠ possessed-rescan: ${findings.length} finding${findings.length > 1 ? "s" : ""} in ${rel}:\n${lines.join("\n")}\n`,
  );
  process.exit(0);
}

main().catch(() => process.exit(0));
