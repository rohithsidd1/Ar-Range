import fs from 'fs';
import path from 'path';

import {errorFingerprint} from '../../lib/errorCode';

/**
 * `4 — Something broke` — the crash card.
 *
 * The frame prints a short code (`ERR-7F3A`) beside the time, a copy disc, and
 * `Home` + `Reload` in the bottom bar. The code has to be quotable, which
 * means it has to be *the same code for the same crash* — that is the whole
 * contract, and it is why the code is a fingerprint of the error's name and
 * message rather than anything read off the stack.
 *
 * This is read from source rather than rendered: `ErrorBoundary` reaches the
 * store and `@react-navigation`, so mounting it here would need a navigator
 * and a provider for a component whose only interesting output is a string.
 * The fingerprint itself is tested for real in `lib/__tests__/errorCode.test.ts`;
 * what is pinned here is that the screen prints *that* fingerprint, and keeps
 * the message next to it.
 */
const SRC = fs.readFileSync(
  path.join(__dirname, '..', 'ErrorBoundary.tsx'),
  'utf8',
);

/** Strip comments so the prose that describes the rule cannot satisfy it. */
const code = (src: string): string =>
  src
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1');

describe('the crash card', () => {
  it('prints the fingerprint, not a stack-derived guess', () => {
    expect(code(SRC)).toMatch(/const code = errorFingerprint\(error\);/);
    // The old derivation took four frames' last name segments off the stack,
    // which a release build minifies to the same name everywhere. The stack is
    // still read — by the COPY button, which is where it belongs — but never
    // by the code.
    const codeLine = code(SRC)
      .split('\n')
      .find(l => l.includes('const code ='));
    expect(codeLine).toBeDefined();
    expect(codeLine).not.toMatch(/stack/);
    expect(SRC).not.toContain("'ERR-0000'");
  });

  it('keeps the full message on the card, below the code', () => {
    const card = SRC.slice(SRC.indexOf('styles.card}>'));
    expect(card).toMatch(/<T v="amount">\{code\}<\/T>/);
    // The time stays where the frame puts it — under the code…
    expect(card).toMatch(/<T v="caption" color="secondary"[^>]*>\s*\{clock\}/);
    // …and the message goes below that, untruncated: a report needs the whole
    // sentence, and COPY carries the stack with it.
    expect(card).toMatch(/<T v="mono" color="secondary"[^>]*>\s*\{error\.message\}/);
    const message = card.indexOf('{error.message}');
    const clock = card.indexOf('{clock}');
    expect(message).toBeGreaterThan(clock);
  });

  it('does not numberOfLines the message away', () => {
    const line = SRC.split('\n').find(l => l.includes('{error.message}'));
    expect(line).not.toContain('numberOfLines');
  });

  it('copies the message and the stack, so the code is a summary of both', () => {
    expect(code(SRC)).toMatch(
      /Clipboard\.setString\(`\$\{error\.message\}\\n\$\{error\.stack \?\? ''\}`\)/,
    );
  });

  it('still offers the two ways out the frame draws', () => {
    // `Home` and `Reload` are `crashStrings()`'s two actions.
    expect(SRC).toMatch(/home: sharedTr\(KEYS\.home\)/);
    expect(SRC).toMatch(/reload: sharedTr\(KEYS\.reload\)/);
    expect(SRC).toContain('label={s.home}');
    expect(SRC).toContain('label={s.reload}');
    // `Home` resolves to the right shell's root, not a hard-coded route:
    // the picker resets to its home screen, staff to the Home tab in Tabs.
    // It resets the ROOT navigator — `useNavigation()` gives a tab root the
    // TAB navigator, which has neither route, so a reset aimed at it was
    // silently invalid.
    expect(SRC).toContain("routes: [{name: 'PickerHome'}]");
    expect(SRC).toContain("routes: [{name: 'Tabs', params: {screen: 'HomeTab'}}]");
    expect(SRC).toMatch(/root\.reset\(\{/);
    // …and it walks to the top of the tree before resetting, never resetting
    // the nearest (tab) navigator directly.
    expect(SRC).toMatch(/let root = navigation as unknown as ResettableNavigation;/);
    expect(SRC).toMatch(/for \(\s*let parent = root\.getParent\(\);[\s\S]*?root = parent;/);
    expect(SRC).not.toMatch(/navigation\.reset\(\{/);
  });

  it('agrees with the pure function it calls', () => {
    // The screen cannot render here, so the two halves are tied together the
    // only way a source read can: the value it prints is the one this returns.
    const e = new TypeError('Cannot read property of undefined');
    expect(errorFingerprint(e)).toMatch(/^ERR-[0-9A-F]{4}$/);
    expect(SRC).toContain('errorFingerprint');
  });
});
