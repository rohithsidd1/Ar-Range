import fs from 'fs';
import path from 'path';

/**
 * THE TOP INSET IS APPLIED EXACTLY ONCE, IN `AppHeader`.
 *
 * The app draws its own headers and draws edge to edge, so exactly one
 * component may add the notch inset. Three things made that untrue:
 *
 *   1. `scrollDefaults` asked iOS for `contentInsetAdjustmentBehavior:
 *      'automatic'`, which makes UIKit start *every* scroll's content below
 *      the safe area. Our content already starts at the top of the window —
 *      `AppHeader` is the first child of the scroll and pads by `insets.top`
 *      itself — so on iOS the notch height was applied twice and the whole
 *      screen sat one inset too low, while Android looked right. Fixed in
 *      `platform/scroll.ts`: `'never'`, on both platforms.
 *
 *   2. Only the root header applied the inset. `ChildHeader` and
 *      `InvertedHeader` had none, so every screen that draws one reached for
 *      `useSafeAreaInsets().top` itself — the inset was the screen's business
 *      in three files at once, and one screen adding its own was a double
 *      inset away. All three variants now take it from `AppHeader`.
 *
 *   3. `KeyboardShell` could pad the top of a screen with no input on it.
 *      It no longer can, and it is only wrapped around screens that own a
 *      `TextInput` (asserted below).
 *
 * Step 8 removes the last exception that was not a screen: the scan chrome
 * used to be a dark camera header with the inset baked in. It is an inset
 * plate on a white screen now, so the chrome owns nothing and Stock In and
 * Stock Out clear the notch through `ChildHeader` like everyone else.
 *
 * Reading source is not a shortcut here: `primitives.tsx` imports
 * `lucide-react-native`, whose untranspiled `.mjs` jest cannot parse, so a
 * rendered assertion is not available and these invariants would otherwise
 * have no test at all.
 */

const ROOT = path.join(__dirname, '..', '..');

const read = (...p: string[]): string =>
  fs.readFileSync(path.join(ROOT, ...p), 'utf8');

const walk = (dir: string): string[] =>
  fs.readdirSync(dir, {withFileTypes: true}).flatMap(e => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      // tests never render; the Gallery is walked by its own probe test below
      if (e.name === '__tests__') return [];
      return walk(p);
    }
    return /\.(ts|tsx)$/.test(e.name) && !/\.test\./.test(e.name) ? [p] : [];
  });

/**
 * Screens that wrap their body in a `KeyboardShell`.
 *
 * Three of the app's `Field`s live inside a bottom sheet rather than a
 * screen — the adjust-counts reason (`racks/AdjustPanel`), the sheet cancel
 * reason (`sheet/SheetSheets`) and the approve/reject review
 * (`inbox/ReviewPanel`). Round 4 moved the sheet onto TrueSheet, which is
 * keyboard-aware natively (the module pans/resizes for the keyboard and
 * coordinates the sheet's own scroll view), so the sheet no longer wraps
 * itself and those panels are covered by reachability instead.
 *
 * `InboxScreen` is deliberately absent: its fields (`ResolvePanel`,
 * `ReviewPanel`) are sheet bodies, and `RackDetailScreen` covers
 * `AdjustPanel`. `SettingsScreen` joins in Step 11 for its godown-name row.
 */
const INPUT_SCREENS = new Set([
  'LoginScreen.tsx',
  'CreateRackScreen.tsx',
  'CreateSkuScreen.tsx',
  'CreateUserScreen.tsx',
  'EditRackScreen.tsx',
  'RackDetailScreen.tsx',
  'SettingsScreen.tsx',
  'UserDetailScreen.tsx',
  'PickerLineScreen.tsx',
  'StockInScreen.tsx',
  'StockOutScreen.tsx',
]);

describe('the top inset — applied once, in AppHeader', () => {
  const primitives = read('ui', 'primitives.tsx');
  const scroll = read('platform', 'scroll.ts');
  const keyboard = read('platform', 'keyboard.tsx');

  it('lives in AppHeader, which reads it once and hands it to every variant', () => {
    // One read, one owner.
    expect(primitives).toMatch(
      /const topInset = useEdges\(\)\.top;[\s\S]*?<ChildHeaderWithCaption[\s\S]*?topInset=\{topInset\}[\s\S]*?<InvertedHeader[\s\S]*?topInset=\{topInset\}/,
    );
    expect(primitives).toMatch(/<RootHeader[\s\S]*?topInset=\{topInset\}/);
    // Each of the three variants is handed the inset, on its own call site.
    expect(
      primitives.match(/topInset=\{topInset\}/g),
    ).toHaveLength(4); // three variants + the child header they delegate to
  });

  it('reaches all three header variants, not just the root one', () => {
    expect(primitives).toMatch(
      /ChildHeader[\s\S]*?style=\{\[styles\.header, \{paddingTop: topInset\}/,
    );
    expect(primitives).toMatch(
      /style=\{\[styles\.inverted, \{paddingTop: slots\.invertedPad \+ topInset\}\]\}/,
    );
    // Step 10: the root header pads by the inset on every arrangement except
    // the 800 x 360 one-row header, which is 8 px top and bottom by
    // measurement and takes no notch inset at all — `7 — Home, landscape`
    // measures `padding: 8px 20px` on a 64-high header.
    expect(primitives).toMatch(
      /styles\.header,\s*oneRow \? styles\.headerOneRow : \{paddingTop: topInset\}/,
    );
    expect(primitives).toMatch(
      /headerOneRow: \{paddingTop: 0, paddingBottom: 0, gap: space\.x3\}/,
    );
  });

  it('never lets a screen apply the top inset when it draws an AppHeader', () => {
    const offenders: string[] = [];
    for (const file of walk(ROOT)) {
      const src = fs.readFileSync(file, 'utf8');
      if (!/paddingTop:\s*insets\.top/.test(src)) continue;
      // A screen that pads itself is only correct when it draws no header of
      // its own making: the login screen and the picker flows, which each
      // build their own back row.
      if (/<AppHeader|<Screen\b|from '\.\.\/ui\/primitives'/.test(src)) {
        if (/<AppHeader\b/.test(src)) {
          offenders.push(path.relative(ROOT, file));
        }
      }
    }
    expect(offenders).toEqual([]);
  });

  it('leaves exactly the headerless screens owning their own inset', () => {
    // Login, the scanner and the picker flows each build their own header
    // block, so they still pad their root. Everything else clears the notch
    // through a header: `AppHeader`, or `ScanChrome` for the dark chrome —
    // Stock In and Stock Out moved off their own padding when `ScanChrome`
    // took it, because both of those screens also render an `AppHeader` in
    // their "Not allowed" state and were one edit away from a double inset.
    // Step 5b adds the picker problem, settings and messages screens: same
    // back-row header block, same rule.
    //
    // Step 9b removes `FindScanScreen` from this list. It used to build its
    // own dark header over the camera; `17 — Camera` in
    // `design/pages/06-staff-inventory.html` is a WHITE screen with the
    // child header — caps `SCAN`, a close disc — over an inset finder plate,
    // which is exactly the chrome `Step 8` gave Stock In and Stock Out. The
    // screen now draws an `AppHeader`, so it takes the inset from there like
    // every other screen.
    const owners = walk(ROOT)
      .filter(f => /paddingTop:\s*insets\.top/.test(fs.readFileSync(f, 'utf8')))
      .map(f => path.relative(ROOT, f))
      .sort();
    expect(owners).toEqual([
      'screens/LoginScreen.tsx',
      'screens/picker/PickerLineScreen.tsx',
      'screens/picker/PickerMessagesScreen.tsx',
      'screens/picker/PickerProblemScreen.tsx',
      'screens/picker/PickerSettingsScreen.tsx',
    ]);
  });

  it('leaves the stock screens clearing the notch through the child AppHeader', () => {
    // Step 8: the scan chrome stopped being a header. `20 — Scanning` draws a
    // white screen with a centred caps title, a close disc and an overflow —
    // the child header — and the camera became an inset plate under it. So the
    // chrome owns no inset at all, and the two stock screens take theirs from
    // the child `AppHeader` (never a bare `ChildHeader`, which defaults the
    // inset to zero), exactly like every other light screen.
    const chrome = code(read('ui', 'scan', 'ScanChrome.tsx'));
    expect(chrome).not.toMatch(/paddingTop/);
    expect(chrome).not.toMatch(/useEdges/);
    expect(chrome).not.toMatch(/useSafeAreaInsets/);
    // The dev overlay is information, not spacing: it must not pad either.
    expect(chrome).not.toMatch(/devOverlay: \{[\s\S]*?paddingTop/);
    for (const screen of ['StockInScreen.tsx', 'StockOutScreen.tsx']) {
      const src = read('screens', 'stock', screen);
      expect(src).toMatch(/variant="child"|<StockBody/);
      expect(src).not.toMatch(/<ChildHeader/);
      expect(src).not.toMatch(/paddingTop:\s*insets\.top/);
    }
    const body = read('screens', 'stock', 'StockBody.tsx');
    expect(body).toMatch(/<AppHeader[\s\S]*?variant="child"/);
    expect(body).not.toMatch(/<ChildHeader/);
  });

  it('stops iOS adding the inset a second time under the header', () => {
    expect(scroll).toMatch(/contentInsetAdjustmentBehavior: 'never' as const/);
    expect(keyboard).toMatch(/contentInsetAdjustmentBehavior: 'never' as const/);
  });

  it('keeps Screen itself at zero, so only the header pads', () => {
    expect(primitives).toMatch(/styles\.screen, \{backgroundColor: bg, paddingTop: 0\}/);
  });
});

/** Strip comments so the prose that *describes* a rule does not trip it. */
const code = (src: string): string =>
  src
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1');

describe('KeyboardShell — never the top, and only where there is an input', () => {
  const keyboard = read('platform', 'keyboard.tsx');

  it('adds no top padding of its own', () => {
    expect(code(keyboard)).not.toMatch(/paddingTop/);
    // `flexGrow`, not the `flex: 1` shorthand: the sheet's body is a child of
    // an auto-height box, where a zero flex basis would collapse it. A screen
    // that wants the shorthand still passes its own `flex: 1`.
    expect(code(keyboard)).toMatch(/style=\{\[\{flexGrow: 1\}, style\]\}/);
    expect(code(keyboard)).not.toMatch(/\{flex: 1\}, style/);
  });

  it('never carries a top pad of its own into a screen', () => {
    // The shell's own contribution is `flex: 1` and nothing else, so no screen
    // can inherit a top pad from it — the four defects this hotfix closed all
    // ended up as one header pushed down for no reason.
    // Round 12: a screen either wraps `KeyboardShell` itself or asks the shell
    // for one with `<Screen keyboard>` — the latter is how Settings and
    // RackDetail do it now that their bodies are the shell's scroll. Either
    // way, a top pad never comes from the avoidance view.
    //
    // The prop match is anchored to the opening tag so an incidental mention of
    // "keyboard" in a comment cannot make a screen count as keyboard-wrapped.
    const screens = walk(ROOT)
      .filter(f => !f.includes(`${path.sep}ui${path.sep}`))
      .filter(f => {
        const src = fs.readFileSync(f, 'utf8');
        return (
          /KeyboardShell[\s\S]*?<\/KeyboardShell>/.test(src) ||
          /<Screen\b[^>]*\bkeyboard\b[^>]*>/.test(src)
        );
      });
    expect(screens.length).toBe(INPUT_SCREENS.size);
    for (const file of screens) {
      const name = path.basename(file);
      expect(INPUT_SCREENS).toContain(name);
    }
  });

  it('does not let a shell-wrapped screen pad the top on its own', () => {
    // `PickerLineScreen` is the one that does — it draws its own back row and
    // has no header component to carry the inset — and it must not also render
    // an `AppHeader`, or the inset lands twice.
    const offenders = walk(ROOT)
      .filter(f => {
        const src = fs.readFileSync(f, 'utf8');
        return (
          /KeyboardShell[\s\S]*?<\/KeyboardShell>/.test(src) &&
          /paddingTop:\s*insets\.top/.test(src) &&
          /<AppHeader\b/.test(src)
        );
      })
      .map(f => path.relative(ROOT, f));
    expect(offenders).toEqual([]);
  });
});

describe('the Gallery proves the inset by measuring it', () => {
  // The board was split by group in Step 12: the probe moved to
  // `gallery/insetProbe.ts` and the screen that mounts it is
  // `gallery/GalleryScreen.tsx`.
  const gallery = read('screens', 'dev', 'gallery', 'GalleryScreen.tsx');
  const probe = read('screens', 'dev', 'gallery', 'insetProbe.ts');

  it('pins an AppHeader to the top of the window and measures its title', () => {
    expect(gallery).toContain('useHeaderInsetProbe');
    expect(probe).toMatch(/measureInWindow\(/);
    expect(gallery).toMatch(/titleRef=\{inset\.titleRef\}/);
  });

  it('reports the measurement next to the expected inset', () => {
    expect(read('screens', 'dev', 'gallery', 'groups', 'headers.tsx')).toContain(
      'inset applied exactly once',
    );
  });

  it('keeps the probe invisible but measurable', () => {
    // opacity, never display:none — an un-laid-out view cannot be measured.
    expect(probe).toMatch(/probe: \{[\s\S]*?opacity: 0/);
    expect(probe).not.toMatch(/probe: \{[\s\S]*?display: 'none'/);
  });
});
