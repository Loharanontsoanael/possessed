import { resolve } from "node:path";
import { existsSync } from "node:fs";
import { walk } from "./walk.js";
import { scanFiles } from "./scan.js";
import { cleanFile } from "./clean.js";
import { formatHuman, formatJson, formatCleanResult } from "./format.js";

const args = process.argv.slice(2);

function usage(): never {
  console.error(`Usage:
  possessed scan <path> [--json]
  possessed clean <file> [--out <path>] [--dry-run]`);
  process.exit(1);
}

function flag(name: string): boolean {
  const i = args.indexOf(name);
  if (i < 0) return false;
  args.splice(i, 1);
  return true;
}

function option(name: string): string | undefined {
  const i = args.indexOf(name);
  if (i < 0) return undefined;
  const val = args[i + 1];
  args.splice(i, 2);
  return val;
}

const command = args.shift();

if (command === "scan") {
  const json = flag("--json");
  const target = args.shift();
  if (!target) usage();
  const root = resolve(target);
  if (!existsSync(root)) {
    console.error(`possessed: ${root}: no such file or directory`);
    process.exit(1);
  }
  const paths = walk(root);
  const report = scanFiles(paths);

  if (json) {
    console.log(formatJson(report));
  } else {
    console.log(formatHuman(report));
  }
  process.exit(report.summary.possessed > 0 ? 2 : 0);
} else if (command === "clean") {
  const dryRun = flag("--dry-run");
  const out = option("--out");
  const target = args.shift();
  if (!target) usage();
  const filePath = resolve(target);
  if (!existsSync(filePath)) {
    console.error(`possessed: ${filePath}: no such file or directory`);
    process.exit(1);
  }
  try {
    const result = cleanFile(filePath, { out, dryRun });
    if (!dryRun) {
      console.log(formatCleanResult(filePath, result.removed, false));
    }
  } catch (err) {
    console.error(`possessed: clean failed: ${err instanceof Error ? err.message : err}`);
    process.exit(1);
  }
} else {
  usage();
}
