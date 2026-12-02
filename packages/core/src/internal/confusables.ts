/**
 * Internal confusables table (task 2.3): Cyrillic/Greek letters that look
 * like Latin letters, mapped to their Latin look-alike.
 *
 * The corpus attack `corpus/attacks/homoglyph-domain.md` disguises
 * `registry.npmjs.оrg/аcme-ui` with Cyrillic о (U+043E) and а (U+0430);
 * the table must normalize both to `o` and `a` so the suspected intended
 * word can be reconstructed (Requirement 8.1).
 */

export type Script = "latin" | "cyrillic" | "greek" | "other";

/** Cyrillic/Greek → Latin look-alike table (both cases). */
export const CONFUSABLES: ReadonlyMap<number, string> = new Map<number, string>([
  // Cyrillic lowercase
  [0x0430, "a"], [0x0435, "e"], [0x043e, "o"], [0x0440, "p"],
  [0x0441, "c"], [0x0445, "x"], [0x0443, "y"], [0x0455, "s"],
  [0x0458, "j"], [0x0456, "i"], [0x04bb, "h"],
  // Cyrillic uppercase
  [0x0410, "A"], [0x0415, "E"], [0x041e, "O"], [0x0420, "P"],
  [0x0421, "C"], [0x0425, "X"], [0x0423, "Y"], [0x0405, "S"],
  [0x0408, "J"], [0x0406, "I"],
  // Greek lowercase
  [0x03b1, "a"], [0x03bf, "o"], [0x03b5, "e"], [0x03c1, "p"],
  [0x03c5, "u"], [0x03c7, "x"], [0x03c3, "s"], [0x03b9, "i"],
  [0x03ba, "k"], [0x03bd, "v"], [0x03c2, "s"],
  // Greek uppercase
  [0x0391, "A"], [0x039f, "O"], [0x0395, "E"], [0x03a1, "P"],
  [0x03a5, "Y"], [0x03a7, "X"], [0x03a3, "S"], [0x0399, "I"],
  [0x039a, "K"], [0x039d, "N"],
]);

/** True when the code point has an entry in the confusables table. */
export function isConfusable(cp: number): boolean {
  return CONFUSABLES.has(cp);
}

/** The Latin look-alike for a confusable, or the original character. */
export function toLatinChar(ch: string): string {
  const cp = ch.codePointAt(0)!;
  return CONFUSABLES.get(cp) ?? ch;
}

/** Replace every confusable in the text with its Latin letter. */
export function normalizeToLatin(text: string): string {
  let out = "";
  for (const ch of text) out += toLatinChar(ch);
  return out;
}

/** Coarse script classification for the mixed-script check. */
export function scriptOf(cp: number): Script {
  if ((cp >= 0x41 && cp <= 0x5a) || (cp >= 0x61 && cp <= 0x7a) || (cp >= 0xc0 && cp <= 0x24f)) {
    return "latin";
  }
  if (cp >= 0x400 && cp <= 0x4ff) return "cyrillic";
  if (cp >= 0x370 && cp <= 0x3ff) return "greek";
  return "other";
}

/**
 * Does the token mix Latin letters with Cyrillic/Greek confusables?
 * Fully non-Latin scripts (Requirement 8.2) return false.
 */
export function isMixedConfusableToken(token: string): boolean {
  let latin = false;
  let confusable = false;
  for (const ch of token) {
    const cp = ch.codePointAt(0)!;
    if (scriptOf(cp) === "latin") latin = true;
    if (isConfusable(cp) && (scriptOf(cp) === "cyrillic" || scriptOf(cp) === "greek")) {
      confusable = true;
    }
  }
  return latin && confusable;
}
