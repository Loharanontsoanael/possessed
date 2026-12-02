/**
 * Internal position utilities (task 2.3).
 *
 * Line/column mapping (1-based, in Unicode code points) and visible-context
 * extraction (the ~80 visible code points around a finding, invisible
 * characters stripped), shared by every detector and the scan facade.
 */

import { stripInvisible } from "./codepoints.js";

export interface LineColumn {
  /** 1-based line number. */
  line: number;
  /** 1-based column, in code points, relative to the line start. */
  column: number;
}

/**
 * Build the line-start table: `lineStarts[i]` is the code-point index where
 * line `i + 1` begins.  Line 1 always starts at 0.
 */
export function buildLineStarts(text: string): number[] {
  const lineStarts: number[] = [0];
  let cp = 0;
  for (const ch of text) {
    if (ch === "\n") lineStarts.push(cp + 1);
    cp++;
  }
  return lineStarts;
}

/**
 * Map a code-point index (0-based) to a 1-based line/column pair.
 *
 * Columns count code points, not UTF-16 code units, so an emoji earlier on
 * the line does not shift the column the way `text.indexOf` arithmetic would.
 */
export function lineColumnAt(text: string, cpIndex: number, lineStarts?: number[]): LineColumn {
  const starts = lineStarts ?? buildLineStarts(text);
  // Find the last line start <= cpIndex.
  let lo = 0;
  let hi = starts.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (starts[mid]! <= cpIndex) lo = mid;
    else hi = mid - 1;
  }
  return { line: lo + 1, column: cpIndex - starts[lo]! + 1 };
}

/**
 * Extract the visible context around a finding: roughly `span` code points
 * of the original text centered on the finding (from `start` to `end`,
 * clamped), with invisible/control characters stripped and whitespace runs
 * collapsed to single spaces so the result renders as one preview line.
 */
export function visibleContext(
  text: string,
  start: number,
  end: number,
  span = 80,
): string {
  const cps = [...text];
  const from = Math.max(0, start - Math.floor(span / 2));
  const to = Math.min(cps.length, end + Math.ceil(span / 2));
  const slice = stripInvisible(cps.slice(from, to).join(""));
  return slice.replace(/\s+/g, " ").trim();
}
