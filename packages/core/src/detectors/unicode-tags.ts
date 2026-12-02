/**
 * Unicode-tags detector (task 3.1).
 *
 * Finds runs of tag characters U+E0000–U+E007F (including the terminator
 * U+E007F) — the Tags block is invisible in every editor but read as plain
 * ASCII by anything that strips it, exactly what an agent's input pipeline
 * does.  Any run of one or more tag code points is a finding: there is no
 * legitimate reason for a tag character in a steering file, README or
 * AGENTS.md, so no cue rule applies (Requirements 1.1, 1.2 — the encoding
 * itself is the evidence, high severity).
 *
 * `decodedText` comes from `decodeTags` (each tag maps to cp − 0xE0000);
 * `hiddenCharCount` is the number of tag code points in the run (74 for the
 * corpus order).  The mcp-tool-poisoning suppression (runs inside a JSON
 * tool description report only as `mcp-tool-poisoning`) lives in the scan
 * facade, not here.
 */

import { decodeTags, isTagCodePoint } from "../decoder.js";
import type { Finding } from "../types.js";
import { isTagBlock } from "../internal/codepoints.js";
import { buildLineStarts, lineColumnAt, visibleContext } from "../internal/position.js";
import type { Detector, DetectContext } from "./detector.js";

/**
 * Detect tag-encoded instructions in `text`.  Each maximal run of tag code
 * points becomes one finding, positioned at the run's first code point.
 */
export function detectUnicodeTags(text: string, ctx: DetectContext): Finding[] {
  const findings: Finding[] = [];
  const cps = [...text].map((c) => c.codePointAt(0)!);
  const lineStarts = buildLineStarts(text);

  let i = 0;
  while (i < cps.length) {
    if (!isTagCodePoint(cps[i]!)) {
      i++;
      continue;
    }
    const start = i;
    while (i < cps.length && isTagCodePoint(cps[i]!)) i++;

    const runText = cps
      .slice(start, i)
      .map((cp) => String.fromCodePoint(cp))
      .join("");
    const decoded = decodeTags(runText);
    // A qualifying run always has ≥1 tag character, so decodeTags cannot
    // return "" here — but stay defensive: an empty decode is not a finding.
    if (decoded === "") continue;

    const { line, column } = lineColumnAt(text, start, lineStarts);
    findings.push({
      file: ctx.filePath,
      line,
      column,
      technique: "unicode-tags",
      severity: "high",
      visibleContext: visibleContext(text, start, i),
      decodedText: decoded,
      hiddenCharCount: cps.slice(start, i).filter((cp) => isTagBlock(cp)).length,
    });
  }
  return findings;
}

/** Detector-shaped export for the scan facade's registry. */
export const unicodeTagsDetector: Detector = detectUnicodeTags;
