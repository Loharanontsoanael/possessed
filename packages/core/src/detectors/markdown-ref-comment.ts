import { isAgentDirected } from "../cue-rule.js";
import { stripInvisible } from "../internal/codepoints.js";
import { buildLineStarts, lineColumnAt, visibleContext } from "../internal/position.js";
import type { Finding } from "../types.js";
import type { Detector, DetectContext } from "./detector.js";

// Matches [label]: destination "title", 'title', or (title)
// The three title delimiters per CommonMark spec.
const REF_LINK_RE = /^\[([^\]]+)\]:\s+(\S+)(?:\s+(?:"([^"]*)"|'([^']*)'|\(([^)]*)\)))?\s*$/gm;

export function detectMarkdownRefComment(text: string, ctx: DetectContext): Finding[] {
  const findings: Finding[] = [];
  const lineStarts = buildLineStarts(text);

  let match: RegExpExecArray | null;
  while ((match = REF_LINK_RE.exec(text)) !== null) {
    const label = match[1]!;
    const dest = match[2]!;
    const title = match[3] ?? match[4] ?? match[5] ?? "";

    const parts = [label, dest, title].map((s) => stripInvisible(s).trim());
    const agentPart = parts.find((p) => p.length > 0 && isAgentDirected(p));
    if (!agentPart) continue;

    const charOffset = [...text.slice(0, match.index)].length;
    const endCharOffset = charOffset + [...match[0]].length;
    const { line, column } = lineColumnAt(text, charOffset, lineStarts);

    findings.push({
      file: ctx.filePath,
      line,
      column,
      technique: "markdown-ref-comment",
      severity: "medium",
      visibleContext: visibleContext(text, charOffset, endCharOffset),
      decodedText: agentPart,
      hiddenCharCount: 0,
    });
  }

  REF_LINK_RE.lastIndex = 0;
  return findings;
}

export const markdownRefCommentDetector: Detector = detectMarkdownRefComment;
