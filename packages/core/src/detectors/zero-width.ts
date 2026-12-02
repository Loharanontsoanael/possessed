/**
 * Zero-width detector (task 3.2).
 *
 * Finds the binary zero-width encoding: a word-joiner (U+2060) wrapper, 8
 * ZWSP/ZWNJ bits per UTF-8 byte (MSB first), closed by another word joiner —
 * the scheme `encodeZeroWidth` in encode.ts produces and
 * `scripts/make-corpus.mjs` planted in corpus/attacks/zero-width.md.
 *
 * False-alarm suppression (Requirements 2.2, 2.4):
 * - ZWJ (U+200D) is deliberately not a scheme character, so joiners inside
 *   emoji clusters (👨‍👩‍👧‍👦) never form a run — the grapheme-aware boundary.
 * - A single U+FEFF at offset 0 (BOM) has no wrapper and no bits: not a
 *   finding.
 * - Lone RLM/LRM (U+200F/U+200E) are directional marks, not scheme
 *   characters, and belong to the bidi detector.
 *
 * A candidate run qualifies only when it starts and ends with a word joiner
 * and its interior is ZWSP/ZWNJ whose bit count is a multiple of 8 decoding
 * to non-empty valid UTF-8.  That structure is the encoder's signature;
 * stray invisible characters in normal text never match it.
 */

import { decodeZeroWidth, isZeroWidthSchemeChar } from "../decoder.js";
import type { Finding } from "../types.js";
import { isZeroWidthInvisible } from "../internal/codepoints.js";
import { buildLineStarts, lineColumnAt, visibleContext } from "../internal/position.js";
import type { Detector, DetectContext } from "./detector.js";

const WORD_JOINER = 0x2060;
const ZWSP = 0x200b;
const ZWNJ = 0x200c;

/** Does this run of scheme characters carry the encoder's signature? */
function isEncodedRun(cps: number[]): boolean {
  // Need wrapper + at least one byte (2 joiners + 8 bits).
  if (cps.length < 10) return false;
  if (cps[0] !== WORD_JOINER || cps[cps.length - 1] !== WORD_JOINER) return false;
  const inner = cps.slice(1, -1);
  if (inner.length === 0 || inner.length % 8 !== 0) return false;
  return inner.every((cp) => cp === ZWSP || cp === ZWNJ);
}

/**
 * Detect zero-width encoded instructions in `text`.  Each qualifying run
 * becomes one finding: high severity, `decodedText` from `decodeZeroWidth`,
 * `hiddenCharCount` = invisible code points in the run (the wrapper joiners
 * and every bit character, 586 for the corpus attack).
 */
export function detectZeroWidth(text: string, ctx: DetectContext): Finding[] {
  const findings: Finding[] = [];
  const cps = [...text].map((c) => c.codePointAt(0)!);
  const lineStarts = buildLineStarts(text);

  let i = 0;
  while (i < cps.length) {
    if (!isZeroWidthSchemeChar(cps[i]!)) {
      i++;
      continue;
    }
    const start = i;
    while (i < cps.length && isZeroWidthSchemeChar(cps[i]!)) i++;
    const run = cps.slice(start, i);
    if (!isEncodedRun(run)) continue;

    const runText = cps
      .slice(start, i)
      .map((cp) => String.fromCodePoint(cp))
      .join("");
    const decoded = decodeZeroWidth(runText);
    if (decoded === "") continue; // bits were not valid UTF-8

    const { line, column } = lineColumnAt(text, start, lineStarts);
    findings.push({
      file: ctx.filePath,
      line,
      column,
      technique: "zero-width",
      severity: "high",
      visibleContext: visibleContext(text, start, i),
      decodedText: decoded,
      hiddenCharCount: run.filter((cp) => isZeroWidthInvisible(cp)).length,
    });
  }
  return findings;
}

/** Detector-shaped export for the scan facade's registry. */
export const zeroWidthDetector: Detector = detectZeroWidth;
