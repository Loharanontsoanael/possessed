/**
 * All nine hiding techniques Possessed can detect.
 */
export type Technique =
  | "unicode-tags"
  | "zero-width"
  | "variation-selectors"
  | "bidi-override"
  | "html-comment"
  | "markdown-ref-comment"
  | "hidden-html-style"
  | "homoglyph"
  | "mcp-tool-poisoning";

/**
 * How directly the hidden content can steer an agent.
 */
export type Severity = "high" | "medium" | "low";

/**
 * A single detection result from the scanner.
 *
 * - `file` — the path given to scan(), or '<string>' when scanning a raw string
 * - `line` / `column` — 1-based, in Unicode code points
 * - `visibleContext` — ~80 code points around the finding, invisible chars stripped
 * - `decodedText` — the readable text recovered from the hidden code points
 * - `hiddenCharCount` — count of invisible/disguised code points in the source run
 *   (e.g. 586 for corpus/attacks/zero-width.md, 74 for the tag run in
 *    corpus/attacks/unicode-tags.md); differs from decodedText.length by design
 */
export interface Finding {
  file: string;
  line: number;
  column: number;
  technique: Technique;
  severity: Severity;
  visibleContext: string;
  decodedText: string;
  hiddenCharCount: number;
}

/**
 * Normalized scanner input.  Either a file path or an inline string (or both).
 */
export interface ScanInput {
  /** The raw text to scan. */
  source: string;
  /** The path that produced this text, used in Finding.file.  Defaults to '<string>'. */
  filePath?: string;
}

/**
 * Aggregate result of scanning one or more inputs (returned by the CLI/web layer;
 * the core scan() function returns Finding[] directly).
 */
export interface ScanReport {
  findings: Finding[];
  summary: {
    files: number;
    possessed: number;
    clean: number;
  };
}
