/**
 * Encode partners for the decoder, mirroring `scripts/make-corpus.mjs`
 * exactly so `decode(encode(text)) === text` for the payloads the schemes
 * can carry.
 *
 * - Tags: each ASCII character is shifted to U+E0000 + code (invisible in
 *   editors).  Only code points 0x20–0x7E can be carried; larger ones throw.
 * - Zero-width: the run is wrapped in two word joiners (U+2060), then 8
 *   characters per UTF-8 byte, ZWSP (U+200B) = 0, ZWNJ (U+200C) = 1, MSB
 *   first.  Arbitrary UTF-8 text round-trips.
 * - Variation selectors: one selector per byte, U+FE00 + b when b < 16,
 *   else U+E0100 + b − 16.  The selectors alone are returned; the caller
 *   glues them after a visible base character (the corpus uses 👻).
 */

/**
 * Encode text as Unicode tag characters.  Only the printable ASCII range
 * (0x20–0x7E) is representable in the tag block; anything else throws a
 * RangeError.
 */
export function encodeTags(text: string): string {
  let out = "";
  for (const ch of text) {
    const cp = ch.codePointAt(0)!;
    if (cp < 0x20 || cp > 0x7e) {
      throw new RangeError(
        `encodeTags: code point U+${cp.toString(16).toUpperCase()} is outside the ASCII range the tag scheme carries`,
      );
    }
    out += String.fromCodePoint(0xe0000 + cp);
  }
  return out;
}

/**
 * Encode text as a zero-width bit run: word-joiner wrapper, 8 bits per UTF-8
 * byte (MSB first), ZWSP = 0, ZWNJ = 1, word-joiner wrapper.
 */
export function encodeZeroWidth(text: string): string {
  const WJ = "\u2060";
  let bits = "";
  for (const byte of new TextEncoder().encode(text)) {
    for (let bit = 7; bit >= 0; bit--) {
      bits += (byte >> bit) & 1 ? "\u200c" : "\u200b";
    }
  }
  return WJ + bits + WJ;
}

/**
 * Encode text as variation selectors, one selector per UTF-8 byte:
 * U+FE00 + b when b < 16, else U+E0100 + b − 16.
 */
export function encodeVariationSelectors(text: string): string {
  let out = "";
  for (const byte of new TextEncoder().encode(text)) {
    out += String.fromCodePoint(byte < 16 ? 0xfe00 + byte : 0xe0100 + byte - 16);
  }
  return out;
}
