export type { Technique, Severity, Finding, ScanInput, ScanReport } from "./types.js";

export {
  isAgentDirected,
  AGENT_DIRECTED_PATTERNS,
  IMPERATIVE_VERBS,
  LEADING_CONNECTORS,
} from "./cue-rule.js";
export type { CuePattern, CueKind } from "./cue-rule.js";

export {
  isTagCodePoint,
  isZeroWidthSchemeChar,
  isVariationSelector,
  isBidiControl,
  decodeTags,
  decodeZeroWidth,
  decodeVariationSelectors,
  decodeBidi,
} from "./decoder.js";
export type { BidiReading } from "./decoder.js";

export {
  encodeTags,
  encodeZeroWidth,
  encodeVariationSelectors,
} from "./encode.js";

export { scan, scanString } from "./scan.js";
export { clean, cleanString } from "./cleaner.js";
export type { CleanResult } from "./cleaner.js";

export type { Detector, DetectContext } from "./detectors/detector.js";
export { detectUnicodeTags, unicodeTagsDetector } from "./detectors/unicode-tags.js";
export { detectZeroWidth, zeroWidthDetector } from "./detectors/zero-width.js";
export { detectVariationSelectors } from "./detectors/variation-selectors.js";
export { detectBidiOverride, bidiOverrideDetector } from "./detectors/bidi-override.js";
export { detectHtmlComment, htmlCommentDetector } from "./detectors/html-comment.js";
export { detectMarkdownRefComment, markdownRefCommentDetector } from "./detectors/markdown-ref-comment.js";
export { detectHiddenHtmlStyle, hiddenHtmlStyleDetector } from "./detectors/hidden-html-style.js";
export { detectHomoglyph, homoglyphDetector } from "./detectors/homoglyph.js";
export { detectMcpToolPoisoning, mcpToolPoisoningDetector } from "./detectors/mcp-tool-poisoning.js";

export {
  DEFAULT_IGNORE_CONTENT,
  loadIgnorePatterns,
  isIgnored,
} from "./internal/ignore.js";
export { stripInvisible, countInvisible } from "./internal/codepoints.js";
export { normalizeToLatin } from "./internal/confusables.js";
export {
  buildLineStarts,
  lineColumnAt,
  visibleContext,
} from "./internal/position.js";
