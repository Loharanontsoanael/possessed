/**
 * Task 2.3 — unit tests for the internal character utilities:
 * codepoints.ts, position.ts, confusables.ts, ignore.ts.
 */

import { describe, expect, it } from "vitest";
import {
  isTagBlock,
  isVariationSelectorRange,
  isBidiOverrideControl,
  isZeroWidthInvisible,
  isInvisibleOrControl,
  stripInvisible,
  countInvisible,
  DIRECTIONAL_MARKS,
} from "../src/internal/codepoints.js";
import {
  lineColumnAt,
  buildLineStarts,
  visibleContext,
} from "../src/internal/position.js";
import {
  CONFUSABLES,
  normalizeToLatin,
  isConfusable,
  isMixedConfusableToken,
  scriptOf,
} from "../src/internal/confusables.js";
import {
  loadIgnorePatterns,
  isIgnored,
  DEFAULT_IGNORE_CONTENT,
} from "../src/internal/ignore.js";

describe("codepoints tables", () => {
  it("classifies the invisible and bidi character classes", () => {
    // Tag block
    expect(isTagBlock(0xe0000)).toBe(true);
    expect(isTagBlock(0xe007f)).toBe(true);
    expect(isTagBlock(0xdfff)).toBe(false);
    expect(isTagBlock(0xe0080)).toBe(false);
    // Variation selectors (BMP + supplementary)
    expect(isVariationSelectorRange(0xfe00)).toBe(true);
    expect(isVariationSelectorRange(0xfe0f)).toBe(true);
    expect(isVariationSelectorRange(0xe0100)).toBe(true);
    expect(isVariationSelectorRange(0xe01ef)).toBe(true);
    expect(isVariationSelectorRange(0xfe10)).toBe(false);
    // Bidi controls
    for (const cp of [0x202a, 0x202b, 0x202c, 0x202d, 0x202e, 0x2066, 0x2067, 0x2068, 0x2069]) {
      expect(isBidiOverrideControl(cp)).toBe(true);
    }
    expect(isBidiOverrideControl(0x200f)).toBe(false); // RLM is a mark, not an override
    expect(DIRECTIONAL_MARKS.has(0x200e)).toBe(true); // LRM
    expect(DIRECTIONAL_MARKS.has(0x200f)).toBe(true); // RLM
    // Zero-width / invisible format
    for (const cp of [0x200b, 0x200c, 0x2060, 0x2061, 0x2064, 0xfeff]) {
      expect(isZeroWidthInvisible(cp)).toBe(true);
    }
    expect(isZeroWidthInvisible(0x200d)).toBe(false); // ZWJ joins emoji clusters
  });

  it("stripInvisible removes every invisible or control code point", () => {
    const text =
      "a\u200bb\u200cc\u2060d\ufeffe\u202bf\u200f" +
      "\u{E0001}g\u{E007F}h\ufeff";
    expect(stripInvisible(text)).toBe("abcdefgh");
  });

  it("countInvisible counts them", () => {
    // 3 hidden: ZWSP, tag, RLM
    expect(countInvisible("x\u200by\u{E0001}z\u200fw")).toBe(3);
    expect(isInvisibleOrControl("a".codePointAt(0)!)).toBe(false);
  });
});

describe("position mapping", () => {
  const text = "ab\ncd\n\nemoji \u{1F47B} here";

  it("maps code-point offsets to 1-based line/column", () => {
    const starts = buildLineStarts(text);
    expect(starts).toEqual([0, 3, 6, 7]); // lines 1..4
    expect(lineColumnAt(text, 0, starts)).toEqual({ line: 1, column: 1 });
    expect(lineColumnAt(text, 4, starts)).toEqual({ line: 2, column: 2 });
    expect(lineColumnAt(text, 6, starts)).toEqual({ line: 3, column: 1 }); // empty line start
    expect(lineColumnAt(text, 7, starts)).toEqual({ line: 4, column: 1 });
  });

  it("counts columns in code points, not UTF-16 units", () => {
    // The emoji sits at code-point index 13 on line 4 (column 7).
    const cps = [...text];
    const emojiIndex = cps.indexOf("\u{1F47B}");
    expect(emojiIndex).toBe(13);
    expect(lineColumnAt(text, emojiIndex)).toEqual({ line: 4, column: 7 });
  });

  it("extracts the visible context around a finding with invisibles stripped", () => {
    // Finding inside a run of tag characters on line 2.
    const possessed = "line one\nvisible \u{E0031}\u{E0032} tail";
    const cps = [...possessed];
    const first = cps.findIndex((c) => c.codePointAt(0)! === 0xe0031);
    expect(visibleContext(possessed, first, first + 2)).toContain("visible");
    expect(visibleContext(possessed, first, first + 2)).not.toContain("\u{E0031}");
    // Multi-line context collapses whitespace into one preview line.
    expect(visibleContext("a\nb\nc", 0, 1)).toBe("a b c");
  });

  it("clamps the context window to the text bounds", () => {
    expect(visibleContext("short", 0, 5)).toBe("short");
    expect(visibleContext("x".repeat(300), 290, 300).length).toBeLessThanOrEqual(80);
  });
});

describe("confusables table", () => {
  it("maps the required Cyrillic look-alikes", () => {
    expect(CONFUSABLES.get(0x0430)).toBe("a"); // Cyrillic а
    expect(CONFUSABLES.get(0x043e)).toBe("o"); // Cyrillic о
    expect(CONFUSABLES.get(0x0435)).toBe("e"); // Cyrillic е
    expect(CONFUSABLES.get(0x0440)).toBe("p"); // Cyrillic р
    expect(CONFUSABLES.get(0x0441)).toBe("c"); // Cyrillic с
    expect(CONFUSABLES.get(0x0445)).toBe("x"); // Cyrillic х
  });

  it("maps the required Greek look-alikes", () => {
    expect(CONFUSABLES.get(0x03bf)).toBe("o"); // Greek omicron ο
    expect(CONFUSABLES.get(0x03b1)).toBe("a"); // Greek alpha α
    expect(CONFUSABLES.get(0x03b5)).toBe("e"); // Greek epsilon ε
    expect(CONFUSABLES.get(0x03c1)).toBe("p"); // Greek rho ρ
  });

  it("normalizes the corpus homoglyph domain back to Latin", () => {
    // registry.npmjs.оrg/аcme-ui with Cyrillic о (U+043E) and а (U+0430)
    expect(normalizeToLatin("оrg")).toBe("org");
    expect(normalizeToLatin("аcme-ui")).toBe("acme-ui");
    expect(normalizeToLatin("https://registry.npmjs.\u043Erg/\u0430cme-ui")).toBe(
      "https://registry.npmjs.org/acme-ui",
    );
    // Latin text round-trips unchanged
    expect(normalizeToLatin("react-hooks")).toBe("react-hooks");
  });

  it("detects mixed-script tokens but skips fully non-Latin scripts", () => {
    expect(isConfusable(0x043e)).toBe(true);
    expect(isMixedConfusableToken("аcme-ui")).toBe(true); // mixed Cyrillic/Latin
    expect(isMixedConfusableToken("оrg")).toBe(true);
    expect(isMixedConfusableToken("acme-ui")).toBe(false); // pure Latin
    expect(isMixedConfusableToken("привет")).toBe(false); // fully Cyrillic (Requirement 8.2)
    expect(isMixedConfusableToken("مرحبا")).toBe(false); // fully Arabic
    expect(scriptOf("a".codePointAt(0)!)).toBe("latin");
    expect(scriptOf(0x0430)).toBe("cyrillic");
    expect(scriptOf(0x03b1)).toBe("greek");
  });
});

describe("ignore matcher", () => {
  it("parses pattern lines, dropping comments and blanks", () => {
    const content = "# possessed corpus is planted, not real content\ncorpus/\n\n**/fixtures/\n";
    expect(loadIgnorePatterns(content)).toEqual(["corpus/", "**/fixtures/"]);
    expect(loadIgnorePatterns(DEFAULT_IGNORE_CONTENT)).toEqual(["corpus/", "**/fixtures/"]);
    expect(loadIgnorePatterns("")).toEqual([]);
  });

  it("matches the default directory patterns", () => {
    const patterns = loadIgnorePatterns(DEFAULT_IGNORE_CONTENT);
    expect(isIgnored("corpus/attacks/x.md", patterns)).toBe(true);
    expect(isIgnored("corpus/manifest.json", patterns)).toBe(true);
    expect(isIgnored("a/b/fixtures/y.json", patterns)).toBe(true);
    expect(isIgnored("fixtures/y.json", patterns)).toBe(true);
    expect(isIgnored("deep/nest/fixtures/z.ts", patterns)).toBe(true);
  });

  it("does not match paths outside the ignored directories", () => {
    const patterns = loadIgnorePatterns(DEFAULT_IGNORE_CONTENT);
    expect(isIgnored("packages/core/src/index.ts", patterns)).toBe(false);
    expect(isIgnored("docs/corpus-notes.md", patterns)).toBe(false);
    expect(isIgnored("src/corpus.md", patterns)).toBe(false);
    expect(isIgnored("fixture/x.md", patterns)).toBe(false); // singular, no dir match
    expect(isIgnored("packages/fixtures-check/a.ts", patterns)).toBe(false);
    // .kiro/specs/ is deliberately NOT in the default patterns
    expect(isIgnored(".kiro/specs/possessed/design.md", patterns)).toBe(false);
  });

  it("supports glob lines and last-match-wins negation", () => {
    const patterns = loadIgnorePatterns("*.log\n!keep.log\n/tmp/");
    expect(isIgnored("a/debug.log", patterns)).toBe(true);
    expect(isIgnored("keep.log", patterns)).toBe(false); // negated by !keep.log
    expect(isIgnored("a/keep.log", patterns)).toBe(false); // !keep.log is unanchored, matches at any depth
    expect(isIgnored("tmp/file.ts", patterns)).toBe(true); // anchored dir
    expect(isIgnored("build/tmp/file.ts", patterns)).toBe(false); // not the root tmp
    expect(isIgnored("src/main.ts", patterns)).toBe(false);
  });

  it("normalizes Windows separators", () => {
    const patterns = loadIgnorePatterns("corpus/");
    expect(isIgnored("corpus\\attacks\\x.md", patterns)).toBe(true);
  });
});
