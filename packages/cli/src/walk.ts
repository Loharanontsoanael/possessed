import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const SKIP_DIRS = new Set(["node_modules", ".git", ".hg", ".svn", "dist", "__pycache__"]);
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB

function isBinary(path: string): boolean {
  const fd = readFileSync(path, { flag: "r" });
  const slice = fd.subarray(0, 512);
  return slice.includes(0);
}

export function walk(root: string): string[] {
  const results: string[] = [];

  function visit(p: string): void {
    let stat;
    try {
      stat = statSync(p);
    } catch {
      return;
    }

    if (stat.isFile()) {
      if (stat.size > MAX_FILE_SIZE) return;
      try {
        if (isBinary(p)) return;
      } catch {
        return;
      }
      results.push(p);
      return;
    }

    if (stat.isDirectory()) {
      let entries;
      try {
        entries = readdirSync(p);
      } catch {
        return;
      }
      for (const name of entries) {
        if (name.startsWith(".") && SKIP_DIRS.has(name)) continue;
        if (SKIP_DIRS.has(name)) continue;
        visit(join(p, name));
      }
    }
  }

  visit(root);
  return results.sort();
}
