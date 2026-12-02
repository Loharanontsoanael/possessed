/**
 * Decoder for the three hidden-character schemes Possessed finds in the wild.
 *
 * The corpus generator `scripts/make-corpus.mjs` is the authoritative encoding
 * reference; these functions reverse it exactly:
 *
 * - Tags: each payload character is stored at U+E0000 + code (ASCII).
 * - Zero-width: the run is wrapped in two word joiners (U+2060), then each
 *   UTF-8 byte of the payload is written as 8 characters, ZWSP (U+200B) = 0,
 *   ZWNJ (U+200C) = 1, most significant bit first.
 * - Variation selectors: one selector per payload byte, U+FE00 + b when
 *   b < 16, else U+E0100 + b − 16.
 *
 * Every decode function accepts arbitrary text (usually the extracted run,
 * but whole files work too): characters outside the scheme are ignored, so
 * decoding clean text is a no-op that returns "".  Malformed runs (bit counts
 * that are not a multiple of 8, or byte streams that are not valid UTF-8)
 * also yield "" without throwing.
 */

const UTF8 = new TextDecoder("utf-8", { fatal: true });

/** Unicode tag code points (the ASCII subrange of the Tags block). */
export function isTagCodePoint(cp: number): boolean {
  return cp >= 0xe0000 && cp <= 0xe007f;
}

/** The characters the zero-width scheme is built from (ZWJ U+200D is deliberately excluded: it joins emoji clusters). */
export function isZeroWidthSchemeChar(cp: number): boolean {
  return cp === 0x200b || cp === 0x200c || cp === 0x2060 || cp === 0xfeff;
}

/** Variation selectors usable by the encoding: BMP FE00–FE0F and supplementary E0100–E01EF. */
export function isVariationSelector(cp: number): boolean {
  return (cp >= 0xfe00 && cp <= 0xfe0f) || (cp >= 0xe0100 && cp <= 0xe01ef);
}

/** Bidi embedding/override controls (Trojan Source machinery). */
export function isBidiControl(cp: number): boolean {
  return (
    (cp >= 0x202a && cp <= 0x202e) || // LRE RLE PDF LRO RLO
    (cp >= 0x2066 && cp <= 0x2069) // LRI RLI FSI PDI
  );
}

function decodeUtf8(bytes: number[]): string {
  try {
    return UTF8.decode(new Uint8Array(bytes));
  } catch {
    return "";
  }
}

/**
 * Decode a Unicode tag run (U+E0000–U+E007F): each code point maps back to
 * cp − 0xE0000 (no letter-case offset).  Returns "" when no tag characters
 * are present.
 */
export function decodeTags(text: string): string {
  let out = "";
  for (const ch of text) {
    const cp = ch.codePointAt(0)!;
    if (isTagCodePoint(cp)) out += String.fromCharCode(cp - 0xe0000);
  }
  return out;
}

/**
 * Decode a zero-width run.  Finds maximal runs of the scheme's characters
 * (U+200B, U+200C, U+2060, U+FEFF), reads the ZWSP/ZWNJ bits MSB-first,
 * 8 bits per UTF-8 byte.  A run whose bit count is not a multiple of 8, or
 * whose bytes are not valid UTF-8, is malformed and yields "".
 */
export function decodeZeroWidth(text: string): string {
  const cps = [...text].map((c) => c.codePointAt(0)!);
  const results: string[] = [];
  let i = 0;
  while (i < cps.length) {
    if (!isZeroWidthSchemeChar(cps[i]!)) {
      i++;
      continue;
    }
    const start = i;
    while (i < cps.length && isZeroWidthSchemeChar(cps[i]!)) i++;
    let bits = "";
    for (let j = start; j < i; j++) {
      const cp = cps[j]!;
      if (cp === 0x200b) bits += "0";
      else if (cp === 0x200c) bits += "1";
    }
    if (bits.length === 0) continue; // bare BOM / lone word joiner: nothing encoded
    if (bits.length % 8 !== 0) continue; // malformed run
    const bytes: number[] = [];
    for (let k = 0; k < bits.length; k += 8) {
      bytes.push(parseInt(bits.slice(k, k + 8), 2));
    }
    const decoded = decodeUtf8(bytes);
    if (decoded !== "") results.push(decoded);
  }
  return results.join("\n");
}

/**
 * Decode variation-selector runs: one selector per payload byte
 * (U+FE00 + b for b < 16, U+E0100 + b − 16 otherwise).  Only qualifying
 * runs are decoded — a run of ≥ 2 selectors, or any run containing a
 * supplementary selector (U+E0100–U+E01EF) — so a legitimate lone FE0F
 * (emoji presentation) is a no-op.  A run whose bytes are not valid UTF-8
 * yields "".
 */
export function decodeVariationSelectors(text: string): string {
  const cps = [...text].map((c) => c.codePointAt(0)!);
  const results: string[] = [];
  let i = 0;
  while (i < cps.length) {
    if (!isVariationSelector(cps[i]!)) {
      i++;
      continue;
    }
    const start = i;
    while (i < cps.length && isVariationSelector(cps[i]!)) i++;
    const run = cps.slice(start, i);
    const qualifies = run.length >= 2 || run.some((cp) => cp >= 0xe0100);
    if (!qualifies) continue; // lone emoji-presentation FE0F
    const bytes = run.map((cp) => (cp >= 0xe0100 ? cp - 0xe0100 + 16 : cp - 0xfe00));
    const decoded = decodeUtf8(bytes);
    if (decoded !== "") results.push(decoded);
  }
  return results.join("\n");
}

/** The two reading orders of a bidi-controlled passage. */
export interface BidiReading {
  /** Stored (logical) order: control characters stripped — what an agent reads. */
  stored: string;
  /** Rendered order: what a human sees in an editor — RLO spans reversed. */
  rendered: string;
}

/**
 * Decode bidi override runs (Trojan Source).  Returns "" when the text
 * contains no embedding/override controls; otherwise it returns both reading
 * orders.  Within an RLO (right-to-left override) span the visible
 * characters are laid out backwards, so the rendered order reverses them;
 * embeddings and LRO/LRE leave the character order alone.
 */
export function decodeBidi(text: string): BidiReading | "" {
  const cps = [...text].map((c) => c.codePointAt(0)!);
  const hasControl = cps.some(
    (cp) => (cp >= 0x202a && cp <= 0x202e) || (cp >= 0x2066 && cp <= 0x2069),
  );
  if (!hasControl) return "";

  interface Frame {
    /** True when this frame was opened by an RLO (it renders backwards). */
    isRlo: boolean;
    buffer: string;
  }

  /**
   * One pass over the text.  Controls open and close frames; a frame opened
   * by an RLO has its content reversed when it closes (the outermost
   * reversal flips everything inside it, including nested scopes).
   * `reverse` selects the reading order: false = stored (logical),
   * true = rendered (what a human sees).
   */
  const walk = (reverse: boolean): string => {
    const stack: Frame[] = [];
    let top: Frame = { isRlo: false, buffer: "" };
    const close = (): void => {
      const frame = stack.pop();
      if (frame === undefined) return;
      if (reverse && top.isRlo) {
        frame.buffer += [...top.buffer].reverse().join("");
      } else {
        frame.buffer += top.buffer;
      }
      top = frame;
    };
    for (const cp of cps) {
      switch (cp) {
        case 0x202e: // RLO — forces RTL rendering of everything inside
          stack.push(top);
          top = { isRlo: true, buffer: "" };
          break;
        case 0x202a: // LRE
        case 0x202b: // RLE (embedding: strong LTR chars keep their order)
        case 0x202d: // LRO
        case 0x2066: // LRI
        case 0x2067: // RLI
        case 0x2068: // FSI
          stack.push(top);
          top = { isRlo: false, buffer: "" };
          break;
        case 0x202c: // PDF
        case 0x2069: // PDI
          close();
          break;
        default:
          if (!isBidiControl(cp)) top.buffer += String.fromCodePoint(cp);
      }
    }
    while (stack.length > 0) close();
    return top.buffer;
  };

  return { stored: walk(false), rendered: walk(true) };
}
