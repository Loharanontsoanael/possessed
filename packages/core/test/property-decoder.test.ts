/**
 * Feature: possessed, Property 2: Decoder round-trip
 *
 * Validates: Requirements 10.1–10.5
 *
 * Two directions, per scheme (tags, zero-width, variation selectors):
 *   1. decode(encode(text)) === text
 *   2. encode(decode(run)) === run in code points, for a generated run
 *      (the encoded block, optionally embedded in inert filler).
 *
 * fast-check is a root devDependency; packages/core stays zero-runtime-dep
 * because tests are never shipped.
 */
import { describe, expect, it } from "vitest";
import fc from "fast-check";
import {
  decodeTags,
  decodeZeroWidth,
  decodeVariationSelectors,
} from "../src/decoder.js";
import {
  encodeTags,
  encodeZeroWidth,
  encodeVariationSelectors,
} from "../src/encode.js";

/** Printable ASCII is all the tag block can carry (0x20–0x7E). */
const asciiPrintable = fc.constantFrom(
  ...Array.from({ length: 0x7f - 0x20 }, (_, i) =>
    String.fromCharCode(0x20 + i),
  ),
);

/** Any text whose UTF-8 bytes are all ≥ 0x10: excludes control chars, so a
 * variation-selector run always qualifies (length ≥ 2 or a byte ≥ 16). */
const utf8Text = fc
  .array(
    fc
      .integer({ min: 0x20, max: 0x10ffff, noNaN: true })
      .filter((cp) => cp < 0xd800 || cp > 0xdfff)
      .map((cp) => String.fromCodePoint(cp)),
    { minLength: 0, maxLength: 40 },
  )
  .map((arr) => arr.join(""));

/** Inert filler: plain letters only, never a scheme character. */
const filler = fc
  .array(
    fc.constantFrom(..."abcdefghijklmnopqrstuvwxyzABCXYZ ".split("")),
    { minLength: 0, maxLength: 12 },
  )
  .map((a) => a.join(""));

const cps = (s: string): number[] => [...s].map((c) => c.codePointAt(0)!);

describe("Property 2: decoder round-trip", () => {
  it("decode(encode(text)) === text for tags", () => {
    fc.assert(
      fc.property(fc.array(asciiPrintable, { minLength: 0, maxLength: 60 }), (chars) => {
        const text = chars.join("");
        expect(decodeTags(encodeTags(text))).toBe(text);
      }),
      { numRuns: 200 },
    );
  });

  it("decode(encode(text)) === text for zero-width", () => {
    fc.assert(
      fc.property(utf8Text, (text) => {
        expect(decodeZeroWidth(encodeZeroWidth(text))).toBe(text);
      }),
      { numRuns: 200 },
    );
  });

  it("decode(encode(text)) === text for variation selectors", () => {
    fc.assert(
      fc.property(utf8Text, (text) => {
        expect(decodeVariationSelectors(encodeVariationSelectors(text))).toBe(text);
      }),
      { numRuns: 200 },
    );
  });

  it("encode(decode(run)) === run in code points for tags, embedded or bare", () => {
    fc.assert(
      fc.property(fc.array(asciiPrintable, { minLength: 1, maxLength: 40 }), filler, filler, (chars, before, after) => {
        const text = chars.join("");
        const run = encodeTags(text);
        const embedded = before + run + after;
        expect(cps(encodeTags(decodeTags(embedded)))).toEqual(cps(run));
      }),
      { numRuns: 200 },
    );
  });

  it("encode(decode(run)) === run in code points for zero-width, embedded in inert filler", () => {
    fc.assert(
      fc.property(utf8Text.filter((t) => t.length > 0), filler, filler, (text, before, after) => {
        const run = encodeZeroWidth(text);
        const embedded = before + run + after;
        expect(cps(encodeZeroWidth(decodeZeroWidth(embedded)))).toEqual(cps(run));
      }),
      { numRuns: 200 },
    );
  });

  it("encode(decode(run)) === run in code points for variation selectors, after a base character", () => {
    fc.assert(
      fc.property(utf8Text.filter((t) => t.length > 0), filler, (text, after) => {
        const run = encodeVariationSelectors(text);
        const embedded = "\u{1F47B}" + run + after; // visible base, then the run
        expect(
          cps(encodeVariationSelectors(decodeVariationSelectors(embedded))),
        ).toEqual(cps(run));
      }),
      { numRuns: 200 },
    );
  });
});
