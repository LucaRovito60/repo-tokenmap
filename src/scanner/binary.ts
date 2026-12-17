/**
 * How many leading bytes are inspected to decide whether a file is binary.
 * Same window git uses (`buffer_is_binary` in git's xdiff-interface.c).
 */
export const BINARY_SNIFF_BYTES = 8000;

/**
 * Git's heuristic: a file is binary if a NUL byte appears in its first
 * 8000 bytes. Cheap, has no false positives on UTF-8 text, and agrees with
 * what `git diff` shows as "Binary files differ".
 *
 * UTF-16 text also contains NUL bytes and is treated as binary, as git does.
 */
export function looksBinary(bytes: Uint8Array): boolean {
  const end = Math.min(bytes.length, BINARY_SNIFF_BYTES);
  for (let i = 0; i < end; i++) {
    if (bytes[i] === 0) return true;
  }
  return false;
}
