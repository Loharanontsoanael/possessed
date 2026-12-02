/**
 * Shared detector contract (design: "detectors are pure functions over
 * strings").  No detector touches the filesystem; the scan facade resolves
 * paths and passes the normalized text plus context here.
 */

import type { Finding } from "../types.js";

/**
 * Everything a detector needs besides the text itself.  `filePath` is the
 * label used in Finding.file (the facade passes the scanned path or
 * '<string>' for raw input).
 */
export interface DetectContext {
  filePath: string;
}

/**
 * A detector: text in, findings out.  Deterministic — no clock, network or
 * randomness — and side-effect free, so the same input always yields the
 * same findings in the same order.
 */
export type Detector = (text: string, ctx: DetectContext) => Finding[];
