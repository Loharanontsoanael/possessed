import type { Finding, ScanReport } from "@possessed/core";

const RESET = "\x1b[0m";
const BOLD = "\x1b[1m";
const RED = "\x1b[31m";
const YELLOW = "\x1b[33m";
const GREEN = "\x1b[32m";
const DIM = "\x1b[2m";
const CYAN = "\x1b[36m";

const SEVERITY_COLOR: Record<string, string> = {
  high: RED,
  medium: YELLOW,
  low: DIM,
};

const TECHNIQUE_LABEL: Record<string, string> = {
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

function truncate(s: string, max: number): string {
  if (s.length <= max) return s;
  return s.slice(0, max - 1) + "…";
}

export function formatFinding(f: Finding): string {
  const color = SEVERITY_COLOR[f.severity] ?? DIM;
  const label = TECHNIQUE_LABEL[f.technique] ?? f.technique;
  const preview = truncate(f.decodedText.replace(/\n/g, " "), 60);
  return `${BOLD}${f.file}:${f.line}:${f.column}${RESET} ${color}[${label}/${f.severity}]${RESET} ${DIM}"${preview}"${RESET}`;
}

export function formatSummary(report: ScanReport): string {
  const { files, possessed, clean } = report.summary;
  const color = possessed > 0 ? RED : GREEN;
  const icon = possessed > 0 ? "!" : "✓";
  return `\n${color}${BOLD}${icon} ${files} file${files === 1 ? "" : "s"} scanned: ${possessed} possessed, ${clean} clean${RESET}`;
}

export function formatHuman(report: ScanReport): string {
  const lines = report.findings.map(formatFinding);
  lines.push(formatSummary(report));
  return lines.join("\n");
}

export function formatJson(report: ScanReport): string {
  return JSON.stringify(report, null, 2);
}

export function formatCleanResult(path: string, removed: number, dryRun: boolean): string {
  if (removed === 0) {
    return `${GREEN}${BOLD}✓${RESET} ${path}: already clean`;
  }
  const verb = dryRun ? "would remove" : "removed";
  return `${CYAN}${BOLD}→${RESET} ${path}: ${verb} ${removed} hidden character${removed === 1 ? "" : "s"}`;
}
