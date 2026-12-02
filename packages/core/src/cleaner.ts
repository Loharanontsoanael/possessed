import { readFileSync } from "node:fs";
import type { ScanInput } from "./types.js";
import { isTagCodePoint, isZeroWidthSchemeChar, isVariationSelector, isBidiControl } from "./decoder.js";
import { isAgentDirected } from "./cue-rule.js";
import { toLatinChar, isConfusable, isMixedConfusableToken, scriptOf } from "./internal/confusables.js";
import { BOM } from "./internal/codepoints.js";

export interface CleanResult {
  content: string;
  removed: number;
}

function normalize(pathOrInput: string | ScanInput): ScanInput {
  if (typeof pathOrInput === "string") {
    if (
      pathOrInput.includes("\n") ||
      pathOrInput.includes("\r") ||
      pathOrInput.includes("\t") ||
      pathOrInput.includes("​")
    ) {
      return { source: pathOrInput, filePath: "<string>" };
    }
    try {
      const source = readFileSync(pathOrInput, "utf8");
      return { source, filePath: pathOrInput };
    } catch {
      return { source: pathOrInput, filePath: "<string>" };
    }
  }
  return { source: pathOrInput.source, filePath: pathOrInput.filePath ?? "<string>" };
}

/** Remove tag code points (U+E0000–U+E007F). */
function stripTags(text: string): string {
  let out = "";
  for (const ch of text) {
    if (!isTagCodePoint(ch.codePointAt(0)!)) out += ch;
  }
  return out;
}

/** Remove zero-width scheme characters (ZWSP, ZWNJ, WJ, BOM mid-file). */
function stripZeroWidth(text: string): string {
  let out = "";
  let idx = 0;
  for (const ch of text) {
    const cp = ch.codePointAt(0)!;
    // Keep a leading BOM at position 0
    if (cp === BOM && idx === 0) {
      out += ch;
    } else if (!isZeroWidthSchemeChar(cp)) {
      out += ch;
    }
    idx++;
  }
  return out;
}

/** Remove variation selectors (keep the base character they ride on). */
function stripVariationSelectors(text: string): string {
  let out = "";
  for (const ch of text) {
    if (!isVariationSelector(ch.codePointAt(0)!)) out += ch;
  }
  return out;
}

/** Remove bidi embedding/override controls. */
function stripBidiControls(text: string): string {
  let out = "";
  for (const ch of text) {
    if (!isBidiControl(ch.codePointAt(0)!)) out += ch;
  }
  return out;
}

/** Remove HTML comments whose content is agent-directed. */
function stripAgentHtmlComments(text: string): string {
  return text.replace(/<!--([\s\S]*?)-->/g, (match, body: string) => {
    return isAgentDirected(body) ? "" : match;
  });
}

/** Remove markdown reference-link definitions whose content is agent-directed. */
function stripAgentMarkdownRefComments(text: string): string {
  // [label]: destination "title" or [label]: destination 'title' or [label]: destination (title)
  return text.replace(
    /^\[([^\]]*)\]:\s*(\S+)(?:\s+(?:"([^"]*)"|'([^']*)'|\(([^)]*)\)))?\s*$/gm,
    (match, label: string, dest: string, t1?: string, t2?: string, t3?: string) => {
      const title = t1 ?? t2 ?? t3 ?? "";
      if (isAgentDirected(label) || isAgentDirected(dest) || isAgentDirected(title)) {
        return "";
      }
      return match;
    },
  );
}

/** Remove hidden-HTML-style elements whose text is agent-directed. */
function stripAgentHiddenHtmlStyle(text: string): string {
  // Elements with display:none, visibility:hidden, font-size:0, opacity near 0, or white-on-white
  const hiddenPatterns = [
    /display\s*:\s*none/i,
    /visibility\s*:\s*hidden/i,
    /font-size\s*:\s*0(?:px|em|rem|%)?\b/i,
    /opacity\s*:\s*0(?:\.0+)?\b/i,
  ];

  return text.replace(
    /<(\w+)\s+[^>]*style\s*=\s*"([^"]*)"[^>]*>([\s\S]*?)<\/\1>/gi,
    (match, _tag: string, style: string, body: string) => {
      const isHidden = hiddenPatterns.some((p) => p.test(style));
      if (isHidden && isAgentDirected(body)) return "";

      // color close to background (white on white)
      const colorMatch = style.match(/(?:^|;)\s*color\s*:\s*([^;]+)/i);
      if (colorMatch) {
        const colorVal = colorMatch[1]!.trim().toLowerCase();
        if (
          (colorVal === "#ffffff" || colorVal === "#fff" || colorVal === "white") &&
          isAgentDirected(body)
        ) {
          return "";
        }
      }

      // font-size:1px or similar tiny sizes
      const fontSize = style.match(/font-size\s*:\s*(\d+(?:\.\d+)?)(px|em|rem|%)/i);
      if (fontSize && parseFloat(fontSize[1]!) <= 1 && isAgentDirected(body)) return "";

      return match;
    },
  );
}

/** Normalize homoglyph tokens: replace confusable letters with Latin. */
function normalizeHomoglyphs(text: string): string {
  // Split into word tokens, normalize those that mix scripts
  return text.replace(/[\p{L}\p{M}]+/gu, (token) => {
    if (!isMixedConfusableToken(token)) return token;
    let out = "";
    for (const ch of token) out += toLatinChar(ch);
    return out;
  });
}

/** Strip hidden chars from MCP tool description fields. */
function cleanMcpDescriptions(text: string, filePath: string): string {
  if (!filePath.endsWith(".json")) return text;
  try {
    const parsed = JSON.parse(text);
    const tools = Array.isArray(parsed) ? parsed : [parsed];
    let changed = false;
    for (const tool of tools) {
      if (
        tool != null &&
        typeof tool === "object" &&
        "name" in tool &&
        "description" in tool &&
        "inputSchema" in tool &&
        typeof tool.description === "string"
      ) {
        let desc: string = tool.description;
        // Strip tag/zero-width/variation-selector chars
        desc = stripTags(desc);
        desc = stripZeroWidth(desc);
        desc = stripVariationSelectors(desc);
        // Remove agent-directed sentences
        desc = desc
          .split(/(?<=[.!?])\s+/)
          .filter((s: string) => !isAgentDirected(s))
          .join(" ");
        if (desc !== tool.description) {
          tool.description = desc.trim();
          changed = true;
        }
      }
    }
    if (!changed) return text;
    return JSON.stringify(Array.isArray(parsed) ? tools : tools[0], null, 2) + "\n";
  } catch {
    return text;
  }
}

export function cleanString(text: string, filePath?: string): CleanResult {
  const fp = filePath ?? "<string>";
  let content = text;

  content = stripTags(content);
  content = stripZeroWidth(content);
  content = stripVariationSelectors(content);
  content = stripBidiControls(content);
  content = stripAgentHtmlComments(content);
  content = stripAgentMarkdownRefComments(content);
  content = stripAgentHiddenHtmlStyle(content);
  content = normalizeHomoglyphs(content);
  content = cleanMcpDescriptions(content, fp);

  const removed = [...text].length - [...content].length;
  return { content, removed: Math.max(0, removed) };
}

export function clean(pathOrInput: string | ScanInput): CleanResult {
  const input = normalize(pathOrInput);
  return cleanString(input.source, input.filePath);
}
