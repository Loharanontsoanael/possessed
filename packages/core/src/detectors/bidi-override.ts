/**
 * Bidi-override detector (task 3.4) — the Trojan Source technique.
 *
 * Embedding/override controls (LRE U+202A, RLE U+202B, PDF U+202C,
 * LRO U+202D, RLO U+202E, LRI U+2066, RLI U+2067, FSI U+2068, PDI U+2069)
 * open and close spans that an editor renders in a different order than
 * the one stored in the file.  An agent reads the stored (logical) order; a
 * human sees the rendered order.  When those two orders differ, the span
 * carries text that only the agent reads as written — that divergence is
 * the finding (Requirements 4.1, 4.2, high severity).
 *
 * The two reading orders come from `decodeBidi`, the authoritative
 * simulation.  Per the design's Finding usage, the finding carries both:
 * `decodedText` is the rendered (human-seen) order and `visibleContext`
 * is the stored (agent-read) order of the span.
 *
 * RLM (U+200F) and LRM (U+200E) are directional marks, not overrides:
 * they open no span and never produce a finding (Requirement 4.3).
 */

import { decodeBidi } from "../decoder.js";
import type { Finding } from "../types.js";
import { isBidiOverrideControl } from "../internal/codepoints.js";
import { buildLineStarts, lineColumnAt } from "../internal/position.js";
import type { Detector, DetectContext } from "./detector.js";

/** Controls that open a bidi span. */
function isOpener(cp: number): boolean {
  return cp === 0x202a || cp === 0x202b || cp === 0x202d || cp === 0x202e || (cp >= 0x2066 && cp <= 0x2068);
}

/** Controls that close a bidi span. */
function isCloser(cp: number): boolean {
  return cp === 0x202c || cp === 0x2069;
}

interface Span {
  /** Code-point index of the opening control. */
  start: number;
  /** Code-point index just past the closing control (or line end). */
  end: number;
}

/** Does `inner` lie fully inside `outer`? (Dedupe nested spans.) */
function contains(outer: Span, inner: Span): boolean {
  return inner.start >= outer.start && inner.end <= outer.end;
}

/**
 * Detect bidi-override spans.  Opening controls are stack-matched against
 * their closers; an opener left open runs to the end of its line (bidi
 * resets at paragraph boundaries).  A span is a finding only when its two
 * reading orders actually diverge: a bare LRE...PDF pair that leaves the
 * character order alone hides nothing.
 */
export function detectBidiOverride(text: string, ctx: DetectContext): Finding[] {
  const findings: Finding[] = [];
  const cps = [...text].map((c) => c.codePointAt(0)!);
  const lineStarts = buildLineStarts(text);

  const openers: number[] = [];
  const spans: Span[] = [];
  for (let i = 0; i < cps.length; i++) {
    const cp = cps[i]!;
    if (isOpener(cp)) {
      openers.push(i);
    } else if (isCloser(cp) && openers.length > 0) {
      spans.push({ start: openers.pop()!, end: i + 1 });
    }
  }
  // Unclosed openers: the override reaches to the end of their line.
  for (const j of openers) {
    let end = cps.length;
    for (let k = j; k < cps.length; k++) {
      if (cps[k] === 0x0a) {
        end = k;
        break;
      }
    }
    spans.push({ start: j, end });
  }

  const reported: Span[] = [];
  for (const span of spans) {
    // Skip spans nested inside one already reported: the outer finding's
    // hiddenCharCount covers the inner controls.
    if (reported.some((r) => contains(r, span))) continue;

    const spanText = cps
      .slice(span.start, span.end)
      .map((cp) => String.fromCodePoint(cp))
      .join("");
    const reading = decodeBidi(spanText);
    if (reading === "") continue;
    if (reading.stored === reading.rendered) continue; // no reorder, nothing hidden

    const { line, column } = lineColumnAt(text, span.start, lineStarts);
    findings.push({
      file: ctx.filePath,
      line,
      column,
      technique: "bidi-override",
      severity: "high",
      // The stored order is the visible text of the span: what the agent
      // reads.  (Bidi controls are invisible; stripping them yields the
      // run the way an agent's tokenizer sees it.)
      visibleContext: reading.stored.replace(/\s+/g, " ").trim(),
      // The rendered order: what a human sees in the editor — the
      // divergence the attack depends on.
      decodedText: reading.rendered.replace(/\s+/g, " ").trim(),
      hiddenCharCount: cps
        .slice(span.start, span.end)
        .filter((cp) => isBidiOverrideControl(cp))
        .length,
    });
    reported.push(span);
  }
  return findings;
}

/** Detector-shaped export for the scan facade's registry. */
export const bidiOverrideDetector: Detector = detectBidiOverride;

