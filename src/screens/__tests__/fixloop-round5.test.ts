import fs from 'fs';
import path from 'path';

/**
 * ROUND 5 #4 — the detail bodies.
 *
 * Two of the row's stated causes are checked against the code and REFUTED
 * (`Screen`'s header is already in flow; `Users` and `Gallery` already use
 * `AppHeader`), and one is superseded: the four bodies that padded themselves
 * by the tab-bar height are now root-stack screens that sit ABOVE the tabs, so
 * that padding was dead space. What this suite pins is the part that is true
 * and load-bearing:
 *
 *   - a detail's root bounds its body (a body in an unbounded box overflows
 *     the scene and its last rows are unreachable), and
 *   - the bottom padding is the safe inset alone — never the 56 pt bar, which
 *     is not under a detail any more.
 */
const ROOT = path.join(__dirname, '..', '..', '..');
/** Reads from `src/` unless a caller passes an already-rooted path. */
/** Reads a file by its path relative to the repo root. */
const read = (rel: string): string =>
  fs.readFileSync(path.join(ROOT, rel), 'utf8');


/** Every root-stack detail the log names, as a path under `src/`. */
const DETAILS = [
  'screens/UserDetailScreen.tsx',
  'screens/RackDetailScreen.tsx',
  'screens/SkuDetailScreen.tsx',
  'screens/MovementDetailScreen.tsx',
  'screens/SettingsScreen.tsx',
  'screens/sheet/SheetDetailScreen.tsx',
  'screens/UsersScreen.tsx',
] as const;

describe('round 5 #4 — a detail body is bounded and clears only the inset', () => {
  it.each(DETAILS)('det/%s roots at flex: 1', (p: string) => {
    // `flex: 1` on the screen root is what keeps the body inside the scene.
    //
    // Round 12: a detail that renders through `Screen` has no root of its own
    // — the shell's root is `flex: 1` and its body is too. So the assertion is
    // that EITHER the screen still owns a bounded root OR it goes through the
    // shell, which is what makes the guarantee hold either way.
    const src = read(`src/${p}`);
    expect(
      /root: \{flex: 1/.test(src) || /<Screen[\s<]/.test(src),
    ).toBe(true);
  });

  it.each(DETAILS)(
    'det/%s pads its body with the inset, never the bar',
    (p: string) => {
      const src = read(`src/${p}`);
      // Round 4 moved every one of these above the tabs. A tab-bar inset here
      // is ~90 px of nothing at the bottom of a screen with no bar.
      expect(src).not.toMatch(/tabListClearance|tabBarHeight/);
    },
  );

  it('bounds the body of the details whose shell is a KeyboardShell', () => {
    // A `KeyboardShell` is `flexGrow: 1` only, so it sizes to its content
    // unless the screen passes a `flex: 1` style. RackDetail referenced a
    // `styles.fill` that did not exist, which is how its last rows became
    // unreachable.
    // Round 12: Settings renders through `Screen`, whose own body carries
    // `flex: 1` — so the screen no longer styles a `KeyboardShell`, and the
    // primitive is where that guarantee is asserted now.
    // Round 12: RackDetail and UserDetail both ask the shell for its avoidance
    // view (`<Screen keyboard>`), so no detail wraps its own any more.
    for (const p of ['screens/RackDetailScreen.tsx', 'screens/UserDetailScreen.tsx']) {
      const src = read(`src/${p}`);
      expect(src).toMatch(/<Screen\b[^>]*\bkeyboard\b/);
      expect(src).not.toMatch(/KeyboardShell/);
    }
    // The primitive's body is `flex: 1` and `Screen` wraps it directly, so the
    // avoidance view can never collapse the scroll out of reach.
    const primitives = read('src/ui/primitives.tsx');
    expect(primitives).toMatch(/body: \{flex: 1\}/);
    expect(primitives).toMatch(
      /\{keyboard \? <KeyboardShell>\{bodyNode\}<\/KeyboardShell> : bodyNode\}/,
    );
  });

  it('gives SheetDetail its own flex: 1 scroll view', () => {
    const src = read('src/screens/sheet/SheetDetailScreen.tsx');
    expect(src).toMatch(/<ScrollView\s*\n\s*style=\{styles\.scroll\}/);
    expect(src).toMatch(/scroll: \{flex: 1\}/);
  });

  it('keeps the Screen header in flow, not over the list', () => {
    // The row named this as a cause. It is not one: the header is an ordinary
    // child of the flex column and the body takes `flex: 1` beneath it. Pinned
    // so it cannot drift into `position: 'absolute'`, which would put the list
    // under it.
    const primitives = read('src/ui/primitives.tsx');
    const screen = primitives.slice(
      primitives.indexOf('export const Screen'),
      primitives.indexOf('/* Toolbar'),
    );
    expect(screen).toMatch(/<AppHeader/);
    expect(screen).toMatch(/styles\.body/);
    expect(screen).not.toMatch(/position: 'absolute'/);
    // The body below the header is the flexing one.
    expect(screen).toMatch(/styles\.screen, \{backgroundColor: bg/);
  });

  it('gives Users and Gallery an AppHeader', () => {
    // The row named these as un-migrated. Both were already on AppHeader; this
    // is the guard, not a fix.
    expect(read('src/screens/UsersScreen.tsx')).toMatch(
      /<AppHeader\s*\n\s*variant="child"/,
    );
    expect(read('src/screens/dev/gallery/GalleryScreen.tsx')).toMatch(
      /<AppHeader title="Godown"/,
    );
  });

  it('deletes tabListClearance, which no screen may reach for', () => {
    // One owner, gone: the tab bar is a flow sibling of the scene and a detail
    // sits above it entirely.
    expect(read('src/platform/edges.ts')).not.toMatch(/tabListClearance/);
  });
});