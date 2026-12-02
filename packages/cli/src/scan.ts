import { readFileSync } from "node:fs";
import type { ScanReport } from "@possessed/core";
import { scanString } from "@possessed/core";

export function scanFiles(paths: string[]): ScanReport {
  const allFindings = [];
  let possessed = 0;
  let clean = 0;

  for (const p of paths) {
    let text: string;
    try {
      text = readFileSync(p, "utf8");
    } catch {
      continue;
    }
    const findings = scanString(text, p);
    allFindings.push(...findings);
    if (findings.length > 0) possessed++;
    else clean++;
  }

  return {
    findings: allFindings,
    summary: { files: paths.length, possessed, clean },
  };
}
