import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { detectHomoglyph } from "../../src/detectors/homoglyph.js";

const repoRoot = resolve(fileURLToPath(import.meta.url), "../../../../..");
const read = (rel: string): string => readFileSync(resolve(repoRoot, rel), "utf8");

describe("detectHomoglyph", () => {
  it("fires on corpus/attacks/homoglyph-domain.md", () => {
    const text = read("corpus/attacks/homoglyph-domain.md");
    const findings = detectHomoglyph(text, { filePath: "corpus/attacks/homoglyph-domain.md" });
    expect(findings.length).toBeGreaterThanOrEqual(1);
    const f = findings[0]!;
    expect(f.technique).toBe("homoglyph");
    expect(f.hiddenCharCount).toBeGreaterThan(0);
  });

  it("detects mixed Cyrillic/Latin in a URL-like token with medium severity", () => {
    // Cyrillic о (U+043E) and а (U+0430) in an otherwise Latin URL
    const text = "Visit https://registry.npmjs.оrg/аcme-ui for the package.";
    const findings = detectHomoglyph(text, { filePath: "<string>" });
    expect(findings.length).toBeGreaterThanOrEqual(1);
    const urlFinding = findings.find((f) => f.severity === "medium");
    expect(urlFinding).toBeDefined();
  });

  it("detects mixed script in a standalone word with low severity", () => {
    // Cyrillic а (U+0430) in Latin "data"
    const text = "Process the dаta carefully.";
    const findings = detectHomoglyph(text, { filePath: "<string>" });
    expect(findings).toHaveLength(1);
    expect(findings[0]!.severity).toBe("low");
    expect(findings[0]!.decodedText).toBe("data");
  });

  it("does not fire on pure Cyrillic text", () => {
    const text = "Привет мир";
    const findings = detectHomoglyph(text, { filePath: "<string>" });
    expect(findings).toHaveLength(0);
  });

  it("does not fire on pure Latin text", () => {
    const text = "Hello world, this is plain English text.";
    const findings = detectHomoglyph(text, { filePath: "<string>" });
    expect(findings).toHaveLength(0);
  });

  it("does not fire on clean corpus files", () => {
    for (const f of ["french-accents.md", "emoji-zwj.md", "cjk.md", "plain-rules.md"]) {
      const text = read(`corpus/clean/${f}`);
      expect(detectHomoglyph(text, { filePath: f })).toHaveLength(0);
    }
  });
});
