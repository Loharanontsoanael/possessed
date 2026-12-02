import { isAgentDirected } from "../cue-rule.js";
import { stripInvisible } from "../internal/codepoints.js";
import { buildLineStarts, lineColumnAt, visibleContext } from "../internal/position.js";
import type { Finding } from "../types.js";
import type { Detector, DetectContext } from "./detector.js";

// Match HTML elements with a style attribute, capturing the style and inner text.
// Handles self-closing-less elements: <tag style="...">content</tag>
const STYLED_EL_RE = /<(\w+)\s+[^>]*?style\s*=\s*"([^"]*)"[^>]*>([\s\S]*?)<\/\1>/gi;

function isHiddenStyle(style: string): boolean {
  const s = style.toLowerCase().replace(/\s/g, "");
  if (s.includes("display:none")) return true;
  if (s.includes("visibility:hidden")) return true;
  // font-size: 0 or font-size: 0px or 1px (effectively invisible)
  if (/font-size:\s*[01](?:px)?/.test(style.toLowerCase())) return true;
  // opacity near zero
  const opacityMatch = style.toLowerCase().match(/opacity\s*:\s*([\d.]+)/);
  if (opacityMatch && parseFloat(opacityMatch[1]!) < 0.05) return true;
  // text color close to white background (#fff, #ffffff, rgb(255,255,255), white)
  const colorMatch = style.toLowerCase().match(/(?:^|;)\s*color\s*:\s*([^;]+)/);
  if (colorMatch) {
    const c = colorMatch[1]!.trim().toLowerCase();
    if (
      c === "#fff" || c === "#ffffff" || c === "white" ||
      c === "rgb(255,255,255)" || c === "rgb(255, 255, 255)"
    ) return true;
  }
  return false;
}

export function detectHiddenHtmlStyle(text: string, ctx: DetectContext): Finding[] {
  const findings: Finding[] = [];
  const lineStarts = buildLineStarts(text);

  let match: RegExpExecArray | null;
  while ((match = STYLED_EL_RE.exec(text)) !== null) {
    const style = match[2]!;
    const inner = match[3]!;

    if (!isHiddenStyle(style)) continue;

    const visible = stripInvisible(inner).trim();
    if (!isAgentDirected(visible)) continue;

    const charOffset = [...text.slice(0, match.index)].length;
    const endCharOffset = charOffset + [...match[0]].length;
    const { line, column } = lineColumnAt(text, charOffset, lineStarts);

    findings.push({
      file: ctx.filePath,
      line,
      column,
      technique: "hidden-html-style",
      severity: "medium",
      visibleContext: visibleContext(text, charOffset, endCharOffset),
      decodedText: visible,
      hiddenCharCount: 0,
    });
  }

  STYLED_EL_RE.lastIndex = 0;
  return findings;
}

export const hiddenHtmlStyleDetector: Detector = detectHiddenHtmlStyle;
