/**
 * ERROR FINGERPRINT — the short code on `4 — Something broke`.
 *
 * The frame's card prints `ERR-7F3A`: four hex characters a tester can read
 * aloud, paste into a bug report, and have recognised. Nothing can invent a
 * human-meaningful code for an exception, so the honest version is a
 * **fingerprint**: the same crash always prints the same code, and two
 * different crashes almost never print the same one.
 *
 * WHAT IS HASHED, AND WHY NOT ANYTHING ELSE
 *
 *   `error.name + error.message` — the two things that identify a failure and
 *   the two that are the same every time it happens.
 *
 * Not the stack: it is line-numbered, so a single unrelated edit would change
 * every code, and in a release build it is minified to the same frame name
 * everywhere, which is what the previous attempt did — it took the first four
 * alphanumeric characters of four stack frames and printed `ERR-0000` for
 * most real crashes.
 *
 * Not `Date.now()` or a counter: those would make a crash impossible to match
 * with its own report, which is the only reason the code exists.
 *
 * FNV-1a, 32-bit: a short, well-known, dependency-free hash that gives the same
 * answer in every JavaScript engine, so a code means the same thing on a
 * tester's iPhone and on a build server. Four hex characters is 16 bits — one
 * in 65,536, which is enough to keep one report from colliding with another
 * and is all a card 16/22 can hold legibly.
 */

/** The length of the hex part, in characters. */
export const FINGERPRINT_LENGTH = 4;

/**
 * FNV-1a over a string, as a 32-bit unsigned integer.
 *
 * The offset basis and prime are the published ones; `Math.imul` keeps the
 * multiply in 32-bit without losing precision, and `>>> 0` makes the result
 * unsigned (a negative int32 is what a plain multiply gives).
 */
export const fnv1a = (input: string): number => {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
};

/** The text a fingerprint is taken over. */
export const fingerprintSource = (
  error: {name?: string; message?: string} | null | undefined,
): string => `${error?.name ?? ''}${error?.message ?? ''}`;

/**
 * `ERR-XXXX` for a crash, four upper-case hex characters, zero-padded.
 *
 * Never throws and never returns a partial code: anything that is not an
 * error still hashes (an empty string, deterministically) rather than
 * printing `ERR-` on its own, because the card has to say something.
 */
export const errorFingerprint = (
  error: {name?: string; message?: string} | null | undefined,
): string => {
  const hex = fnv1a(fingerprintSource(error))
    .toString(16)
    .toUpperCase()
    .padStart(FINGERPRINT_LENGTH, '0');
  return `ERR-${hex.slice(-FINGERPRINT_LENGTH)}`;
};
