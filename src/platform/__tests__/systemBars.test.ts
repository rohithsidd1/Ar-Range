import fs from 'fs';
import path from 'path';

import {
  ROOT,
  code,
  read,
  walk,
  loadFor,
} from './harness';

/**
 * STEP 11 — STATUS BAR AND SYSTEM BARS: one owner, declared per screen.
 *
 * iOS takes the glyph style per screen through react-native-screens; Android's
 * is a window flag, so the *declaration* is per screen and the *application* is
 * single. The bottom clearance is the other half of the safe area: one number,
 * one owner, and never inside a list's own content container.
 */

describe('the system bars follow the surface a screen declares', () => {
  const {statusBarStyleForSurface, systemBarStyleForSurface} = require('../edges');

  it('inverts the glyphs for a dark plate and not for a light one', () => {
    // The camera plate is #161616, so a screen drawn on it needs light
    // glyphs; everything else is on `ground` and needs dark ones.
    expect(statusBarStyleForSurface('dark')).toBe('light');
    expect(statusBarStyleForSurface('light')).toBe('dark');
    expect(systemBarStyleForSurface('dark')).toBe('light');
    expect(systemBarStyleForSurface('light')).toBe('dark');
  });

  it('reads the same way as the palette the iOS options use', async () => {
    const nav = await loadFor('ios', 'navigation');
    const {statusBarStyleFor} = nav;
    // A light screen: the palette's ink is dark, so the bar wants dark
    // glyphs — and the surface mapping agrees.
    const light = statusBarStyleFor({ink: '#111111'} as never);
    expect(light).toBe(statusBarStyleForSurface('light'));
    // A dark screen: light ink, light glyphs.
    expect(statusBarStyleFor({ink: '#F2F2F2'} as never)).toBe(
      statusBarStyleForSurface('dark'),
    );
  });

  it('inverts the page answer for a screen topped by the ink block', async () => {
    const nav = await loadFor('ios', 'navigation');
    const {statusBarStyleFor, statusBarStyleForInk} = nav;
    // The ink block IS `color.ink`, so it is the one surface whose glyphs are
    // the OPPOSITE of the page's. Asserted as a disagreement, not as a literal
    // expression: a copy of `statusBarStyleFor` satisfies any expression-shaped
    // assertion and leaves an invisible clock on a black header, which is exactly
    // what happened once.
    //
    //  - light theme: ink near-black -> the page wants dark glyphs, the block
    //    wants light ones.
    //  - dark theme: ink near-white -> the page wants light glyphs, the block
    //    wants dark ones.
    const lightTheme = {ink: '#111111'} as never;
    const darkTheme = {ink: '#F2F2F2'} as never;
    expect(statusBarStyleFor(lightTheme)).toBe(statusBarStyleForSurface('light'));
    expect(statusBarStyleForInk(lightTheme)).toBe(statusBarStyleForSurface('dark'));
    expect(statusBarStyleForInk(lightTheme)).not.toBe(statusBarStyleFor(lightTheme));
    expect(statusBarStyleFor(darkTheme)).toBe(statusBarStyleForSurface('dark'));
    expect(statusBarStyleForInk(darkTheme)).toBe(statusBarStyleForSurface('light'));
    expect(statusBarStyleForInk(darkTheme)).not.toBe(statusBarStyleFor(darkTheme));
  });

  it('hands the platform library a style, and never imports it directly', () => {
    const edges = code(read('src', 'platform', 'edges.ts'));
    expect(edges).toMatch(/require\('react-native-edge-to-edge'\)\.SystemBars/);
    expect(edges).toMatch(/style: systemBarStyleForSurface\(surface\)/);
    // Android-only, and lazily: the module does not exist on iOS.
    expect(edges).toMatch(/if \(Platform\.OS !== 'android'\) return null;/);
  });

  it('applies one SystemBars for the whole app, declared per screen', () => {
    const app = code(read('App.tsx'));
    expect(app).toContain('<ScreenBars scheme={scheme} />');
    expect(app).not.toMatch(/<SystemBars\b/);

    // `Screen` is the declaration site, and it is the only one.
    const primitives = read('src', 'ui', 'primitives.tsx');
    // Round 13: still one call site, now with an `active` flag so an embedded
    // screen declares nothing — its host already declared this window's surface.
    // The surface itself is `dark ?? inkHeader`: a screen whose header is the
    // ink block declares `dark` by handing `Screen` that header, which is how
    // the four detail screens stopped drawing dark glyphs on ink.
    expect(primitives).toMatch(
      /useScreenBars\(\(dark \?\? inkHeader\) \? 'dark' : 'light', !embedded\)/,
    );
    expect(primitives).toMatch(/variant === 'inverted'/);
    expect(primitives.match(/useScreenBars\(/g)).toHaveLength(1);

    // No screen reaches for the library or for Platform.OS.
    const offenders = walk(path.join(ROOT, 'src', 'screens')).filter(f =>
      /react-native-edge-to-edge/.test(fs.readFileSync(f, 'utf8')),
    );
    expect(offenders).toEqual([]);
  });

  it('falls back to the theme before any screen has declared one', () => {
    // Read without the react-native mock: `edges.ts` imports
    // safe-area-context, whose native spec needs the real module registry.
    const bars = require('../systemBars');
    expect(bars.activeSurface('light')).toBe('light');
    expect(bars.activeSurface('dark')).toBe('dark');
    expect(bars.surfaceForScheme('dark')).toBe('dark');
    expect(bars.surfaceForScheme('light')).toBe('light');
  });

  it('resolves nothing for the status bar on a screen with no override', () => {
    // Step 9b rebuilt `FindScanScreen` as a white screen with an inset
    // finder plate (`17 — Camera`), so the dark-plate override it used to
    // carry would now put light glyphs on white. It must be gone, and the
    // palette default must be the only source.
    const app = read('App.tsx');
    expect(app).not.toMatch(/statusBarStyle: 'light'/);
    expect(app).not.toMatch(/#161616/);
  });
});

/* ------------------------------------------------------------------ */
/* Edges: the bottom inset, once per screen                            */
/* ------------------------------------------------------------------ */

describe('bottomClearance — one number, one owner', () => {
  const {bottomClearance} = require('../edges');

  it('is the inset where there is one, and a grid step where there is not', () => {
    expect(bottomClearance(34)).toBe(34);
    expect(bottomClearance(0)).toBe(8);
    expect(bottomClearance(4)).toBe(8);
    // The floor is a parameter, so the flow bar can ask for its own.
    expect(bottomClearance(0, 12)).toBe(12);
  });

  it('is applied as content padding by Screen, never as a drawn spacer', () => {
    // Round 13: the spacer was a sibling `View` under the scroll, in the surface
    // colour, so it sat ON TOP of the last rows instead of under them — the
    // ~8 px white strip above the tab-bar border, with the final rows unreachable
    // behind it. Clearance is now `paddingBottom` on the content container, so
    // it scrolls with the content and nothing is drawn below the scroll view.
    const primitives = code(read('src', 'ui', 'primitives.tsx'));
    // One owner left: `BottomBar`'s padding. `Screen` asks the platform helper.
    expect(primitives.match(/bottomClearance\(/g)).toHaveLength(1);
    expect(primitives).toMatch(/scrollUnderClearance\(edges\.bottomInset, tabRoot\)/);
    // And the spacer itself is gone, not merely moved.
    expect(primitives).not.toMatch(
      /<View style=\{\{height: bottomClearance/,
    );
    expect(primitives).not.toMatch(/height: bottomClearance/);
    // A list must not add its own *tab-bar-sized* inset by hand: the tab bar
    // is a flow sibling of the scene, so it cannot cover the last row, and
    // a second inset would scroll 56 px of nothing. Round 3 #4 keeps this
    // rule but routes the one legitimate clearance — tab-visible scroll
    // bodies — through `tabListClearance` in `edges.ts`, so it is greppable
    // in exactly one place. (The flex: 1 chain is the load-bearing half of
    // that fix: an unbounded ScrollView overflows the scene and its last
    // rows render under the bar with no way to reach them.)
    // Three owners, and no screen: the tab bar, the flow bar (both in
    // primitives) and the sheet.
    const withInset = walk(path.join(ROOT, 'src'))
      .filter(f => /edges\.bottomInset/.test(fs.readFileSync(f, 'utf8')))
      .map(f => path.relative(ROOT, f))
      .sort();
    // Round 3 #4 adds the four tab-visible scroll bodies, which read the
    // inset only through `tabListClearance` (asserted above to be the sole
    // helper) — everything else is unchanged. Round 9 adds the user detail,
    // whose content clears the home indicator via `bottomClearance(inset, 24)`
    // (stripped before the `listPads` match below, so still no raw inset).
    // Round 12 removes SettingsScreen: its body clearance is the shell's
    // (`Screen`'s trailing `bottomClearance` spacer), since it no longer owns
    // its scroll. Every other owner is unchanged.
    expect(withInset).toEqual([
      'src/platform/sheet.tsx',
      'src/platform/tabbar.tsx',
      'src/screens/UsersScreen.tsx',
      'src/screens/sheet/SheetDetailScreen.tsx',
      'src/ui/primitives.tsx',
    ]);
    // No list content container reaches for the raw inset or the bar height
    // directly; tab-visible bodies use the helper (stripped before matching),
    // and the platform sheet pads its own native container (it is already in
    // the owner list above — screens never do this).
    const listPads = walk(path.join(ROOT, 'src'))
      .filter(f => {
        const rel = path.relative(ROOT, f);
        if (rel === path.join('src', 'platform', 'sheet.tsx')) return false;
        const src = fs
          .readFileSync(f, 'utf8')
          .replace(
            /bottomClearance\(edges\.bottomInset(?:, \d+)?\)/g,
            '',
          );
        return /contentContainerStyle[\s\S]{0,200}(bottomInset|tabBarHeight)/.test(
          src,
        );
      })
      .map(f => path.relative(ROOT, f));
    expect(listPads).toEqual([]);
    // Round 5 #4: `tabListClearance` is GONE. Round 4 put every detail above
    // the tabs, so the four bodies that used it were carrying 56 pt + inset of
    // dead space at the bottom of a screen with no bar under it. Details now
    // use `bottomClearance(inset, 24)`; nothing needs the bar's height.
    const edges = code(read('src', 'platform', 'edges.ts'));
    expect(edges).not.toMatch(/tabListClearance/);
    const allSrc = walk(path.join(ROOT, 'src'))
      .map(f => fs.readFileSync(f, 'utf8'))
      .join('\n');
    expect(allSrc).not.toMatch(/tabListClearance/);
  });

  it('keeps the tab bar in flow, so it cannot overlap a list', () => {
    // The claim "content inset above the tab bar (56 + inset)" holds because
    // the bar occupies layout space. `position: absolute` here would make
    // every list's last row unreachable.
    const metrics = code(read('src', 'platform', 'tabMetrics.ts'));
    expect(metrics).not.toMatch(/position:\s*'absolute'[\s\S]{0,120}borderTopWidth/);
    const tabbar = code(read('src', 'platform', 'tabbar.tsx'));
    expect(tabbar).not.toMatch(/styles\.bar,?\s*\{[\s\S]{0,40}position:\s*'absolute'/);
    // The bar clears the home indicator itself.
    expect(tabbar).toMatch(/height: tabBarHeight\(edges\.bottomInset\)/);
    expect(tabbar).toMatch(/paddingBottom: edges\.bottomInset/);
  });
});

/* ------------------------------------------------------------------ */
/* Keyboard                                                            */
/* ------------------------------------------------------------------ */
