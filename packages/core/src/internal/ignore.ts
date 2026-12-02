/**
 * Internal `.possessedignore` matcher (task 2.3, Requirement 16.5).
 *
 * Gitignore-style: one path or glob per line, `#` comments, blank lines
 * ignored, `!` negations (last match wins).  A trailing slash makes the
 * pattern a directory pattern: it matches the directory and everything
 * under it.  A pattern with no interior slash matches at any depth;
 * a double-star prefix matches any number of leading directories.
 *
 * The default content (created with the hooks) is "corpus" (directory) and
 * "fixtures" (directory, any depth) only — ".kiro/specs" is deliberately
 * NOT ignored, specs are a real attack surface and the rescan hook must
 * cover them.
 */

/** Default `.possessedignore` content shipped with the hooks task. */
export const DEFAULT_IGNORE_CONTENT = "corpus/\n**/fixtures/\n";

/**
 * Parse `.possessedignore` content into pattern lines: trimmed, comments
 * (`#`) and blank lines removed.  Negation patterns (leading `!`) are kept
 * in order so `isIgnored` can apply last-match-wins semantics.
 */
export function loadIgnorePatterns(content: string): string[] {
  return content
    .split(/\r?\n/)
    .map((line) => {
      const hash = line.indexOf("#");
      return hash >= 0 ? line.slice(0, hash) : line;
    })
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

function escapeRegex(s: string): string {
  return s.replace(/[.+^${}()|[\]\\]/g, "\\$&");
}

/** Translate one glob body (`*`, `?`) to a regex fragment over `/` paths. */
function globBody(pattern: string): string {
  return pattern
    .replace(/\*\*/g, "\u0000DOUBLESTAR\u0000")
    .split("*")
    .map(escapeRegex)
    .join("[^/]*")
    .replace(/\?/g, "[^/]")
    .replace(/\u0000DOUBLESTAR\u0000/g, ".*");
}

function compile(pattern: string): { regex: RegExp; negate: boolean; dir: boolean } {
  let p = pattern;
  let negate = false;
  if (p.startsWith("!")) {
    negate = true;
    p = p.slice(1);
  }
  let dir = false;
  if (p.endsWith("/")) {
    dir = true;
    p = p.slice(0, -1);
  }
  if (p === "") return { regex: /$^/, negate, dir }; // never matches

  let anchored = false;
  if (p.startsWith("**/")) {
    p = p.replace(/^\*\*\/+/, "");
  } else if (p.startsWith("/")) {
    p = p.slice(1);
    anchored = true;
  } else if (p.includes("/")) {
    anchored = true; // interior slash: anchored to the pattern root
  }
  // Unanchored patterns match at any depth; anchored ones only from the path root.
  const prefix = anchored ? "^" : "^(?:.*/)?";
  // Directory patterns match the directory itself and everything inside it.
  const suffix = dir ? "(?:/.*)?$" : "$";
  const body = globBody(p);
  return { regex: new RegExp(prefix + body + suffix), negate, dir };
}

/**
 * Is `path` ignored by the pattern list?
 *
 * `path` may use `/` or `\` separators.  Directory patterns match the
 * directory itself and everything inside it; the last matching pattern
 * wins, so a later `!pattern` can un-ignore an earlier match.
 */
export function isIgnored(path: string, patterns: string[]): boolean {
  const normalized = path.replace(/\\/g, "/").replace(/^\.\//, "");
  let ignored = false;
  for (const raw of patterns) {
    const { regex, negate, dir } = compile(raw);
    if (regex.test(normalized)) ignored = !negate;
  }
  return ignored;
}
