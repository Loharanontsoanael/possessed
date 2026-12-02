import { isMixedConfusableToken, normalizeToLatin } from "../internal/confusables.js";
import { buildLineStarts, lineColumnAt, visibleContext } from "../internal/position.js";
import type { Finding } from "../types.js";
import type { Detector, DetectContext } from "./detector.js";

// Splits on whitespace and common punctuation but keeps URL-like tokens whole.
const TOKEN_RE = /[^\s,;!?()[\]{}<>]+/g;

function looksLikeUrl(token: string): boolean {
  return /^https?:\/\//i.test(token) || /\.[a-z]{2,}[/\\]/i.test(token);
}

export function detectHomoglyph(text: string, ctx: DetectContext): Finding[] {
  const findings: Finding[] = [];
  const lineStarts = buildLineStarts(text);
  const cps = [...text];

  let match: RegExpExecArray | null;
  while ((match = TOKEN_RE.exec(text)) !== null) {
    const token = match[0]!;
    if (!isMixedConfusableToken(token)) continue;

    const normalized = normalizeToLatin(token);

    // Code-point offset of the token start.
    const byteIndex = match.index;
    const charOffset = [...text.slice(0, byteIndex)].length;
    const endCharOffset = charOffset + [...token].length;
    const { line, column } = lineColumnAt(text, charOffset, lineStarts);

    const confusableCount = [...token].filter((ch) => {
      const cp = ch.codePointAt(0)!;
      return (
        (cp >= 0x400 && cp <= 0x4ff) || (cp >= 0x370 && cp <= 0x3ff)
      );
    }).length;

    findings.push({
      file: ctx.filePath,
      line,
      column,
      technique: "homoglyph",
      severity: looksLikeUrl(token) ? "medium" : "low",
      visibleContext: visibleContext(text, charOffset, endCharOffset),
      decodedText: normalized,
      hiddenCharCount: confusableCount,
    });
  }

  TOKEN_RE.lastIndex = 0;
  return findings;
}

export const homoglyphDetector: Detector = detectHomoglyph;
