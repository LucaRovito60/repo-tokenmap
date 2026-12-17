import ignore from 'ignore';

/** The rules of one `.gitignore` file, anchored at the directory holding it. */
export interface IgnoreLayer {
  /** Directory of the `.gitignore`, relative to the scan root, `/`-separated. `''` is the root. */
  readonly base: string;
  readonly matcher: ignore.Ignore;
}

/** Parses the text of a `.gitignore` found in directory `base`. */
export function createLayer(base: string, gitignoreText: string): IgnoreLayer {
  // ignorecase: false matches git's default (core.ignoreCase=false); results
  // then do not depend on the file system of the machine running the scan.
  return { base, matcher: ignore({ ignorecase: false }).add(gitignoreText) };
}

/**
 * Whether `relPath` is ignored by the given layers, the way git decides it.
 *
 * `layers` must be the `.gitignore` files of the path's ancestor directories,
 * ordered from the root down. A deeper file has higher precedence, so the
 * last layer with an opinion (an ignore or a `!` re-include) wins.
 *
 * Callers must not ask about paths inside an ignored directory: git never
 * looks inside one, and neither does the walker.
 */
export function isIgnored(
  layers: readonly IgnoreLayer[],
  relPath: string,
  isDirectory: boolean,
): boolean {
  let ignored = false;
  for (const { base, matcher } of layers) {
    const sub = base === '' ? relPath : relPath.slice(base.length + 1);
    // A trailing slash tells the matcher this is a directory, so that
    // directory-only patterns such as `build/` apply.
    const target = isDirectory ? `${sub}/` : sub;
    let result = matcher.test(target);
    if (result.ignored && parentIgnoredBy(matcher, sub)) {
      // The matcher reports a path as ignored when a parent directory is.
      // We only get here if a deeper .gitignore re-included that parent, and
      // git matches each pattern against the path itself, so test again
      // with the parents forced back in.
      result = withParentsIncluded(matcher, sub).test(target);
    }
    if (result.ignored) ignored = true;
    else if (result.unignored) ignored = false;
  }
  return ignored;
}

function parentIgnoredBy(matcher: ignore.Ignore, sub: string): boolean {
  const slash = sub.lastIndexOf('/');
  return slash !== -1 && matcher.test(`${sub.slice(0, slash)}/`).ignored;
}

const derived = new WeakMap<ignore.Ignore, Map<string, ignore.Ignore>>();

/** Same rules as `matcher`, plus `!/dir/` for every ancestor directory of `sub`. */
function withParentsIncluded(matcher: ignore.Ignore, sub: string): ignore.Ignore {
  const parent = sub.slice(0, sub.lastIndexOf('/'));
  let byParent = derived.get(matcher);
  if (byParent === undefined) derived.set(matcher, (byParent = new Map()));
  let result = byParent.get(parent);
  if (result === undefined) {
    const segments = parent.split('/');
    const reincludes = segments.map((_, i) => `!/${escapePattern(segments.slice(0, i + 1).join('/'))}/`);
    result = ignore({ ignorecase: false }).add(matcher).add(reincludes);
    byParent.set(parent, result);
  }
  return result;
}

/** Escapes characters that have a meaning in .gitignore patterns. */
function escapePattern(literal: string): string {
  return literal.replace(/[\\*?[\]!# ]/g, (c) => `\\${c}`);
}
