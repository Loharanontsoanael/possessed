import { readFileSync } from "node:fs";
import type { Finding, ScanInput, Technique } from "./types.js";
import { detectUnicodeTags } from "./detectors/unicode-tags.js";
import { detectZeroWidth } from "./detectors/zero-width.js";
import { detectVariationSelectors } from "./detectors/variation-selectors.js";
import { detectBidiOverride } from "./detectors/bidi-override.js";
import { detectHtmlComment } from "./detectors/html-comment.js";
import { detectMarkdownRefComment } from "./detectors/markdown-ref-comment.js";
import { detectHiddenHtmlStyle } from "./detectors/hidden-html-style.js";
import { detectHomoglyph } from "./detectors/homoglyph.js";
import { detectMcpToolPoisoning } from "./detectors/mcp-tool-poisoning.js";
import type { Detector, DetectContext } from "./detectors/detector.js";

const TECHNIQUE_ORDER: readonly Technique[] = [
  "unicode-tags",
  "zero-width",
  "variation-selectors",
  "bidi-override",
  "html-comment",
  "markdown-ref-comment",
  "hidden-html-style",
  "homoglyph",
  "mcp-tool-poisoning",
];

const DETECTORS: readonly Detector[] = [
  detectUnicodeTags,
  detectZeroWidth,
  (text, ctx) => detectVariationSelectors(text, ctx.filePath),
  detectBidiOverride,
  detectHtmlComment,
  detectMarkdownRefComment,
  detectHiddenHtmlStyle,
  detectHomoglyph,
  detectMcpToolPoisoning,
];

function isMcpToolJson(text: string, filePath: string): boolean {
  if (filePath.endsWith(".json")) {
    try {
      const parsed = JSON.parse(text);
      const obj = Array.isArray(parsed) ? parsed[0] : parsed;
      return (
        obj != null &&
        typeof obj === "object" &&
        "name" in obj &&
        "description" in obj &&
        "inputSchema" in obj
      );
    } catch {
      return false;
    }
  }
  return false;
}

function normalize(pathOrInput: string | ScanInput): ScanInput {
  if (typeof pathOrInput === "string") {
    if (
      pathOrInput.includes("\n") ||
      pathOrInput.includes("\r") ||
      pathOrInput.includes("\t") ||
      pathOrInput.includes("​")
    ) {
      return { source: pathOrInput, filePath: "<string>" };
    }
    try {
      const source = readFileSync(pathOrInput, "utf8");
      return { source, filePath: pathOrInput };
    } catch {
      return { source: pathOrInput, filePath: "<string>" };
    }
  }
  return { source: pathOrInput.source, filePath: pathOrInput.filePath ?? "<string>" };
}

function compareTechnique(a: Technique, b: Technique): number {
  return TECHNIQUE_ORDER.indexOf(a) - TECHNIQUE_ORDER.indexOf(b);
}

function compareFindings(a: Finding, b: Finding): number {
  if (a.line !== b.line) return a.line - b.line;
  if (a.column !== b.column) return a.column - b.column;
  return compareTechnique(a.technique, b.technique);
}

/**
 * Scan a file or inline string for hidden instructions.
 * When given a file path string, reads it; when given a ScanInput, uses the
 * source directly. Returns findings sorted by (line, column, technique).
 */
export function scan(pathOrInput: string | ScanInput): Finding[] {
  const input = normalize(pathOrInput);
  return runDetectors(input.source, input.filePath!);
}

export function scanString(text: string, filePath?: string): Finding[] {
  return runDetectors(text, filePath ?? "<string>");
}

function runDetectors(text: string, filePath: string): Finding[] {
  const ctx: DetectContext = { filePath };
  const isMcp = isMcpToolJson(text, filePath);

  const allFindings: Finding[] = [];

  // Run MCP detector first if applicable, to gather suppression ranges
  let mcpFindings: Finding[] = [];
  if (isMcp) {
    mcpFindings = detectMcpToolPoisoning(text, ctx);
    allFindings.push(...mcpFindings);
  }

  for (let i = 0; i < DETECTORS.length; i++) {
    const technique = TECHNIQUE_ORDER[i]!;

    // MCP detector already ran
    if (technique === "mcp-tool-poisoning") continue;

    const detector = DETECTORS[i]!;
    const findings = detector(text, ctx);

    if (isMcp && mcpFindings.length > 0) {
      // Suppress findings that overlap with MCP tool description ranges
      for (const f of findings) {
        const overlaps = mcpFindings.some(
          (mf) => f.line === mf.line && f.column >= mf.column,
        );
        if (!overlaps) allFindings.push(f);
      }
    } else {
      allFindings.push(...findings);
    }
  }

  allFindings.sort(compareFindings);
  return allFindings;
}
