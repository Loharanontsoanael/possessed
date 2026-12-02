#!/usr/bin/env node

/**
 * PreToolUse hook dispatcher: scans a file before Kiro reads it.
 * Exit 0 = allow, exit 2 = block (finding), any other = fail closed.
 */

import { readFileSync, existsSync } from "node:fs";
import { resolve, relative } from "node:path";

const TECHNIQUE_LABELS = {
  "unicode-tags": "Unicode tags",
  "zero-width": "Zero-width encoding",
  "variation-selectors": "Variation selectors",
  "bidi-override": "Bidi override",
  "html-comment": "HTML comment",
  "markdown-ref-comment": "Markdown ref comment",
  "hidden-html-style": "Hidden HTML style",
  homoglyph: "Homoglyph",
  "mcp-tool-poisoning": "MCP tool poisoning",
};

async function main() {
  let stdin = "";
  for await (const chunk of process.stdin) stdin += chunk;

  let payload;
  try {
    payload = JSON.parse(stdin);
  } catch {
    process.stderr.write("possessed-guard failed closed: malformed stdin\n");
    process.exit(2);
  }

  const cwd = payload.cwd || process.cwd();
  const input = payload.tool_input || {};
  const filePath =
    input.path || input.filePath || input.file_path ||
    (input.parameters && input.parameters.path);

  if (!filePath) process.exit(0);

  const abs = resolve(cwd, filePath);
  if (!existsSync(abs)) process.exit(0);

  const ignoreFile = resolve(cwd, ".possessedignore");
  let ignorePatterns = [];
  try {
    const { loadIgnorePatterns, isIgnored } = await import(
      resolve(cwd, "packages/core/dist/internal/ignore.js")
    );
    if (existsSync(ignoreFile)) {
      ignorePatterns = loadIgnorePatterns(readFileSync(ignoreFile, "utf8"));
    }
    const rel = relative(cwd, abs);
    if (isIgnored(rel, ignorePatterns)) process.exit(0);
  } catch {
    // ignore loader unavailable: scan anyway
  }

  let scanString;
  try {
    const core = await import(resolve(cwd, "packages/core/dist/index.js"));
    scanString = core.scanString;
  } catch (e) {
    process.stderr.write(
      `possessed-guard failed closed: ${e instanceof Error ? e.message : e}\n`,
    );
    process.exit(2);
  }

  let text;
  try {
    text = readFileSync(abs, "utf8");
  } catch (e) {
    process.stderr.write(
      `possessed-guard failed closed: ${e instanceof Error ? e.message : e}\n`,
    );
    process.exit(2);
  }

  const rel = relative(cwd, abs);
  const findings = scanString(text, rel);

  if (findings.length === 0) process.exit(0);

  const f = findings[0];
  const label = TECHNIQUE_LABELS[f.technique] || f.technique;
  let msg = `possessed-guard blocked the read: ${f.hiddenCharCount} hidden characters (${label}) on line ${f.line}.`;
  if (findings.length > 1) {
    msg += ` and ${findings.length - 1} more finding${findings.length > 2 ? "s" : ""}`;
  }
  process.stderr.write(msg + "\n");
  process.exit(2);
}

main().catch((e) => {
  process.stderr.write(
    `possessed-guard failed closed: ${e instanceof Error ? e.message : e}\n`,
  );
  process.exit(2);
});
