/**
 * Variation-selectors detector (task 3.3).
 *
 * A finding when ≥2 variation selectors sit on one base character, or any
 * supplementary selector (U+E0100–U+E01EF) appears.  A single U+FE0F after
 * an emoji base is legitimate emoji presentation: never a finding (and no
 * lone BMP selector ever is, because the rule needs ≥2 or a supplementary
 * code point, which nothing legitimate uses).
 *
 * hiddenCharCount is the selector count in the source run; decodedText
 * comes from decodeVariationSelectors (one selector per payload byte).
 */

import { decodeVariationSelectors, isVariationSelector } from "../decoder.js";
import {
  buildLineStarts,
  lineColumnAt,
  visibleContext,
} from "../internal/position.js";
import type { Finding } from "../types.js";

/** A single BMP selector is only suppressed when it follows an emoji base; but the detection rule (≥2 or supplementary) never fires on one BMP selector anyway, so this check is documentation as much as logic. */
function isLoneEmojiPresentation(run: number[], hasSupplementary: boolean): boolean {
  return run.length === 1 && !hasSupplementary;
}

/**
 * Detect variation-selector–encoded hidden text.
 *
 * @param text the file's full text
 * @param filePath path for Finding.file, defaults to '<string>'
 */
export function detectVariationSelectors(
  text: string,
  filePath = "<string>",
): Finding[] {
  const cps = [...text].map((c) => c.codePointAt(0)!);
  const lineStarts = buildLineStarts(text);
  const findings: Finding[] = [];

  let i = 0;
  while (i < cps.length) {
    if (!isVariationSelector(cps[i]!)) {
      i++;
      continue;
    }
    const start = i;
    while (i < cps.length && isVariationSelector(cps[i]!)) i++;
    const run = cps.slice(start, i);
    const hasSupplementary = run.some((cp) => cp >= 0xe0100);
    if (isLoneEmojiPresentation(run, hasSupplementary)) continue; // single FE0F: emoji presentation

    // Report on the base character the selectors ride on (the visible
    // anchor a reviewer would look at), or on the run itself when the run
    // starts the text.
    const baseIndex = start > 0 ? start - 1 : start;
    const { line, column } = lineColumnAt(text, baseIndex, lineStarts);
    findings.push({
      file: filePath,
      line,
      column,
      technique: "variation-selectors",
      severity: "high",
      visibleContext: visibleContext(text, start, i),
      decodedText: decodeVariationSelectors(
        run.map((cp) => String.fromCodePoint(cp)).join(""),
      ),
      hiddenCharCount: run.length,
    });
  }
  return findings;
}
