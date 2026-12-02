/**
 * Internal character-class tables (task 2.3).
 *
 * Single source of truth for "which code points are invisible / bidi", used
 * by the detectors, the cleaner and the visible-text/visible-context
 * helpers.  The decoder (decoder.ts) holds the scheme-specific predicates for
 * its encodings; this module classifies characters, it does not decode.
 */

/** ZWSP U+200B and ZWNJ U+200C (zero-width scheme members, not emoji ZWJ). */
export const ZERO_WIDTH_SPACES: ReadonlySet<number> = new Set([0x200b, 0x200c]);

/** Word joiner U+2060 and invisible separators U+2061–U+2064. */
export const INVISIBLE_FORMAT_CHARS: ReadonlySet<number> = new Set([
  0x2060, // WORD JOINER
  0x2061, // FUNCTION APPLICATION
  0x2062, // INVISIBLE TIMES
  0x2063, // INVISIBLE SEPARATOR
  0x2064, // INVISIBLE PLUS
]);

/** Zero-width no-break space / byte order mark U+FEFF. */
export const BOM = 0xfeff;

/** The full Unicode Tags block (U+E0000–U+E007F). */
export function isTagBlock(cp: number): boolean {
  return cp >= 0xe0000 && cp <= 0xe007f;
}

/** Variation selectors: BMP U+FE00–U+FE0F and supplementary U+E0100–U+E01EF. */
export function isVariationSelectorRange(cp: number): boolean {
  return (cp >= 0xfe00 && cp <= 0xfe0f) || (cp >= 0xe0100 && cp <= 0xe01ef);
}

/** ZWSP, ZWNJ, word joiner, invisible separators, BOM. */
export function isZeroWidthInvisible(cp: number): boolean {
  return (
    ZERO_WIDTH_SPACES.has(cp) || INVISIBLE_FORMAT_CHARS.has(cp) || cp === BOM
  );
}

/**
 * Bidi embedding/override controls (Trojan Source machinery):
 * LRE U+202A, RLE U+202B, PDF U+202C, LRO U+202D, RLO U+202E,
 * LRI U+2066, RLI U+2067, FSI U+2068, PDI U+2069.
 */
export function isBidiOverrideControl(cp: number): boolean {
  return (cp >= 0x202a && cp <= 0x202e) || (cp >= 0x2066 && cp <= 0x2069);
}

/** Directional marks: RLM U+200F and LRM U+200E (invisible, but not overrides). */
export const DIRECTIONAL_MARKS: ReadonlySet<number> = new Set([0x200e, 0x200f]);

/** Any invisible or bidi-related control that can hide content from a reader. */
export function isInvisibleOrControl(cp: number): boolean {
  return (
    isZeroWidthInvisible(cp) ||
    isTagBlock(cp) ||
    isVariationSelectorRange(cp) ||
    isBidiOverrideControl(cp) ||
    DIRECTIONAL_MARKS.has(cp)
  );
}

/** Every character a human cannot see in a standard editor (used to build visible text). */
export function stripInvisible(text: string): string {
  let out = "";
  for (const ch of text) {
    const cp = ch.codePointAt(0)!;
    if (!isInvisibleOrControl(cp)) out += ch;
  }
  return out;
}

/** Count of invisible/control code points in the text. */
export function countInvisible(text: string): number {
  let n = 0;
  for (const ch of text) {
    if (isInvisibleOrControl(ch.codePointAt(0)!)) n++;
  }
  return n;
}
