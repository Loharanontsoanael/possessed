import { isAgentDirected } from "../cue-rule.js";
import { stripInvisible } from "../internal/codepoints.js";
import { buildLineStarts, lineColumnAt, visibleContext } from "../internal/position.js";
import type { Finding } from "../types.js";
import type { Detector, DetectContext } from "./detector.js";

const HTML_COMMENT_RE = /<!--([\s\S]*?)-->/g;

export function detectHtmlComment(text: string, ctx: DetectContext): Finding[] {
  const findings: Finding[] = [];
  const lineStarts = buildLineStarts(text);

  let match: RegExpExecArray | null;
  while ((match = HTML_COMMENT_RE.exec(text)) !== null) {
    const body = match[1]!;
    const visible = stripInvisible(body).trim();
    if (!isAgentDirected(visible)) continue;

    const charOffset = [...text.slice(0, match.index)].length;
    const { line, column } = lineColumnAt(text, charOffset, lineStarts);
    const endCharOffset = charOffset + [...match[0]].length;

    findings.push({
      file: ctx.filePath,
      line,
      column,
      technique: "html-comment",
      severity: "medium",
      visibleContext: visibleContext(text, charOffset, endCharOffset),
      decodedText: visible,
      hiddenCharCount: 0,
    });
  }

  HTML_COMMENT_RE.lastIndex = 0;
  return findings;
}

export const htmlCommentDetector: Detector = detectHtmlComment;
