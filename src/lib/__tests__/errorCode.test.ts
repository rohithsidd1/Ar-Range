import {
  FINGERPRINT_LENGTH,
  errorFingerprint,
  fingerprintSource,
  fnv1a,
} from '../errorCode';

/**
 * THE CRASH FINGERPRINT.
 *
 * `4 — Something broke` prints `ERR-7F3A` on its card: four hex characters a
 * tester can quote in a bug report. Nothing can invent a meaningful code for
 * an exception, so this is a fingerprint of `name + message` — the same crash
 * always prints the same code, which is the only property that makes the code
 * worth having.
 *
 * The previous implementation read the *stack*: four frames' last name
 * segments, first four alphanumerics, `ERR-0000` when it came up short. That
 * fails in exactly the case the card exists for — a release build's stack is
 * minified to the same name everywhere and carries line numbers, so a code
 * changed with every build and read `ERR-0000` for most crashes.
 */

const crash = (message: string, name = 'TypeError'): Error => {
  const e = new Error(message);
  e.name = name;
  return e;
};

describe('fnv1a', () => {
  it('is the published 32-bit FNV-1a, so the answer is engine-independent', () => {
    // The reference vectors for FNV-1a/32.
    expect(fnv1a('')).toBe(0x811c9dc5);
    expect(fnv1a('a')).toBe(0xe40c292c);
    expect(fnv1a('foobar')).toBe(0xbf9cf968);
  });

  it('stays unsigned and 32-bit for a long input', () => {
    const long = 'TypeError'.repeat(500);
    const h = fnv1a(long);
    expect(Number.isInteger(h)).toBe(true);
    expect(h).toBeGreaterThanOrEqual(0);
    expect(h).toBeLessThanOrEqual(0xffffffff);
  });
});

describe('errorFingerprint', () => {
  it('prints ERR- plus four upper-case hex characters', () => {
    const code = errorFingerprint(crash('Cannot read property of undefined'));
    expect(code).toMatch(/^ERR-[0-9A-F]{4}$/);
    expect(code).toHaveLength(`ERR-`.length + FINGERPRINT_LENGTH);
  });

  it('is the same for the same crash, every time', () => {
    const first = errorFingerprint(crash('Sheet is already completed'));
    const second = errorFingerprint(crash('Sheet is already completed'));
    expect(second).toBe(first);
    // …including a different instance, which is the point: two testers who
    // hit the same bug on two devices print the same code.
    expect(errorFingerprint(new TypeError('Sheet is already completed'))).toBe(
      first,
    );
  });

  it('differs for two different crashes', () => {
    const a = errorFingerprint(crash('Cannot read property of undefined'));
    const b = errorFingerprint(crash('Only 3 available on B-12'));
    expect(b).not.toBe(a);
  });

  it('differs when only the error name differs', () => {
    // `name` is part of the source, so a `TypeError` and a `RangeError` with
    // the same text are still two different bugs.
    expect(errorFingerprint(crash('boom', 'TypeError'))).not.toBe(
      errorFingerprint(crash('boom', 'RangeError')),
    );
  });

  it('ignores the stack entirely', () => {
    // Two crashes that differ only in where they were thrown are the same
    // crash; two that differ only in a line number are also the same crash.
    const withStack = (extra: string): Error => {
      const e = crash('Network request failed');
      e.stack = `TypeError: Network request failed\n${extra}`;
      return e;
    };
    expect(errorFingerprint(withStack('    at one (src/a.ts:12:3)'))).toBe(
      errorFingerprint(withStack('    at two (src/b.ts:99:3)')),
    );
    // And a build that ships no stack at all still fingerprints.
    const noStack = crash('Network request failed');
    noStack.stack = undefined;
    expect(errorFingerprint(noStack)).toBe(
      errorFingerprint(withStack('    at one (src/a.ts:12:3)')),
    );
  });

  it('never prints a partial or empty code', () => {
    // Whatever it is handed — including nothing — it prints something that
    // matches the shape, because a bare `ERR-` on the card is worse than a
    // code that identifies nothing.
    for (const input of [null, undefined, {}, {name: ''}, {message: ''}]) {
      expect(errorFingerprint(input)).toMatch(/^ERR-[0-9A-F]{4}$/);
    }
  });

  it('pads a small hash so the card never changes width', () => {
    // FNV-1a is not a fixed-width digest, so a leading zero is possible.
    // `padStart` before slicing is what keeps the card four characters wide.
    const codes = Array.from({length: 400}, (_, i) =>
      errorFingerprint(crash(`message number ${i}`)),
    );
    for (const c of codes) {
      expect(c).toHaveLength(`ERR-`.length + FINGERPRINT_LENGTH);
    }
  });

  it('hashes the name and the message, and nothing else', () => {
    expect(fingerprintSource(crash('boom'))).toBe('TypeErrorboom');
    expect(fingerprintSource(null)).toBe('');
    // The two halves are concatenated without a separator, so `('ab','c')`
    // and `('a','bc')` collide — which is a deliberate trade for a fixed
    // 16-bit space, and both are vanishingly unlikely as a real pair.
    expect(fingerprintSource({name: 'ab', message: 'c'})).toBe(
      fingerprintSource({name: 'a', message: 'bc'}),
    );
  });

  it('is stable across a rebuild of the module', () => {
    // Re-require with a clean registry: the value must not depend on any
    // module-level state, or two builds could print different codes for one
    // crash.
    jest.resetModules();
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const again = require('../errorCode');
    expect(again.errorFingerprint(crash('Cannot read property of undefined'))).toBe(
      errorFingerprint(crash('Cannot read property of undefined')),
    );
    expect(again.fnv1a('foobar')).toBe(0xbf9cf968);
  });
});
