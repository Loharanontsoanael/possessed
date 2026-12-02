import { readFileSync, writeFileSync, renameSync } from "node:fs";
import { dirname, join } from "node:path";
import { cleanString } from "@possessed/core";
import type { CleanResult } from "@possessed/core";

export function cleanFile(
  path: string,
  opts: { out?: string; dryRun?: boolean },
): CleanResult {
  const text = readFileSync(path, "utf8");
  const result = cleanString(text, path);

  if (opts.dryRun) {
    process.stdout.write(result.content);
    return result;
  }

  const target = opts.out ?? path;
  const tmp = join(dirname(target), `.possessed-clean-${process.pid}.tmp`);
  writeFileSync(tmp, result.content, "utf8");
  renameSync(tmp, target);
  return result;
}
