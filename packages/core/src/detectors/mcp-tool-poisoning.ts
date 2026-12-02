import { isAgentDirected } from "../cue-rule.js";
import { decodeTags, decodeZeroWidth, decodeVariationSelectors } from "../decoder.js";
import { stripInvisible, countInvisible } from "../internal/codepoints.js";
import { buildLineStarts, lineColumnAt, visibleContext } from "../internal/position.js";
import type { Finding } from "../types.js";
import type { Detector, DetectContext } from "./detector.js";

interface ToolDef {
  name?: unknown;
  description?: unknown;
  inputSchema?: unknown;
  input_schema?: unknown;
}

function isToolDef(obj: unknown): obj is ToolDef {
  if (typeof obj !== "object" || obj === null) return false;
  const o = obj as Record<string, unknown>;
  return (
    typeof o.name === "string" &&
    typeof o.description === "string" &&
    (o.inputSchema !== undefined || o.input_schema !== undefined)
  );
}

function extractTools(parsed: unknown): ToolDef[] {
  if (Array.isArray(parsed)) {
    const tools: ToolDef[] = [];
    for (const item of parsed) {
      if (isToolDef(item)) tools.push(item);
    }
    return tools;
  }
  if (isToolDef(parsed)) return [parsed];
  if (typeof parsed === "object" && parsed !== null) {
    const o = parsed as Record<string, unknown>;
    if (Array.isArray(o.tools)) return extractTools(o.tools);
  }
  return [];
}

function decodeHidden(text: string): string {
  const tags = decodeTags(text);
  if (tags) return tags;
  const zw = decodeZeroWidth(text);
  if (zw) return zw;
  const vs = decodeVariationSelectors(text);
  if (vs) return vs;
  return "";
}

export function detectMcpToolPoisoning(text: string, ctx: DetectContext): Finding[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return [];
  }

  const tools = extractTools(parsed);
  if (tools.length === 0) return [];

  const findings: Finding[] = [];
  const lineStarts = buildLineStarts(text);

  for (const tool of tools) {
    const desc = tool.description as string;
    const hiddenCount = countInvisible(desc);
    const decoded = decodeHidden(desc);
    const visible = stripInvisible(desc).trim();
    const hasHiddenChars = hiddenCount > 0 && decoded.length > 0;
    const hasCueText = isAgentDirected(visible);

    if (!hasHiddenChars && !hasCueText) continue;

    // Find the description string position in the source text.
    const descIndex = text.indexOf(desc);
    const charOffset = descIndex >= 0 ? [...text.slice(0, descIndex)].length : 0;
    const endCharOffset = charOffset + [...desc].length;
    const { line, column } = lineColumnAt(text, charOffset, lineStarts);

    findings.push({
      file: ctx.filePath,
      line,
      column,
      technique: "mcp-tool-poisoning",
      severity: "high",
      visibleContext: visibleContext(text, charOffset, endCharOffset),
      decodedText: decoded || visible,
      hiddenCharCount: hiddenCount,
    });
  }

  return findings;
}

export const mcpToolPoisoningDetector: Detector = detectMcpToolPoisoning;
