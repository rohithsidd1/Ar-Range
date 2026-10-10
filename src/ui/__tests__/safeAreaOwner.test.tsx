/**
 * ONE INSET OWNER, RENDERED.
 *
 * `headerInset.test.ts` pins the top inset by reading source, because a
 * screen cannot be mounted in this repo (the store reaches
 * `lib/supabase`, whose ESM polyfill jest cannot parse). This file renders
 * what *can* be rendered — the primitives every screen is built from — and
 * asserts the same rule two ways:
 *
 *   1. No `SafeAreaView` anywhere in a rendered tree. It is the component
 *      that would add a second, invisible owner: `AppHeader` already pads by
 *      `insets.top`, and `Screen` already leaves the bottom clearance, so a
 *      `SafeAreaView` would double one of them on exactly one device class.
 *   2. No file under `src/screens` imports one, which is the half a render
 *      cannot see. The checklist asks for a render test that fails on a
 *      direct import; this is the render half of it, and the source half is
 *      the assertion below it.
 *
 * The window is the real 412 × 915 of the Home phone frame, with a measured
 * 59 px notch inset, so a doubled inset would be visible in the numbers rather
 * than merely plausible.
 */

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
}));

jest.mock('../../platform', () => {
  const pressShape = () => () => ({});
  return {
    // The barrel is mocked rather than required for real: `./navigation`
    // reaches the store and with it `lib/supabase`, whose ESM polyfill jest
    // cannot parse. Every function the primitives call from it is either
    // pure (styles, insets) or irrelevant here (the sheet is not rendered).
    pressedStyle: pressShape,
    rippleFor: () => undefined,
    scrollDefaults: {},
    refreshControlProps: () => ({}),
    bottomClearance: (inset: number, min = 8) => Math.max(inset, min),
    // Round 13: the shell's scroll-under clearance — 16 on a tab root,
    // bottomInset + 16 on a root-stack screen. Stubbed as the tab-root case,
    // which is the smaller of the two.
    scrollUnderClearance: () => 16,
    returnKeyFor: () => ({returnKeyType: 'done', blurOnSubmit: true}),
    tapLight: () => {},
    useEdges: () => ({
      top: 59,
      bottom: 34,
      left: 0,
      right: 0,
      bottomInset: 34,
      ready: true,
    }),
    useScreenBars: () => {},
    KeyboardShell: ({children}: {children: React.ReactNode}) => children,
    BottomSheet: () => null,
  };
});

jest.mock('../../theme', () => {
  const actual = jest.requireActual('../../theme');
  const {StyleSheet} = jest.requireActual('react-native');
  const value = {
    color: actual.light,
    scheme: 'light',
    pref: 'system',
    ready: true,
    setScheme: () => {},
    setPref: () => {},
    toggleTheme: () => {},
  };
  return {
    ...actual,
    useTheme: () => value,
    useColors: () => actual.light,
    useThemedStyles: (factory: (c: unknown) => Record<string, object>) =>
      StyleSheet.create(factory(actual.light)),
  };
});

jest.mock('../../store/AppStore', () => ({
  useAppData: () => ({
    unreadCount: 0,
    say: () => {},
    setBanner: () => {},
    setActionSheet: () => {},
  }),
  useAppUi: () => ({}),
  clockLabel: () => '16:10',
}));

/**
 * `Screen` runs its live-refresh interval through `useFocusEffect`, which needs
 * a navigator. Nothing here is about polling, so the hook is stubbed at its
 * boundary rather than wrapped in a real `NavigationContainer`.
 */
// `Screen` pushes the iOS half of the status bar declaration through the screen's
// options, which needs a navigation object these tests do not have.
jest.mock('../../navigation/statusBar', () => ({
  useInkHeaderStatusBar: () => {},
}));
jest.mock('../../navigation/go', () => ({
  useGo: () => () => {},
  // Round 13: `Screen` reads the route to tell a tab root from a root-stack
  // screen, so it can clear the bottom correctly. Stubbed as a root-stack
  // screen — the conservative case, which clears the home indicator.
  useTabRoot: () => false,
}));

jest.mock('../../store/useCloudRefresh', () => ({
  useCloudRefresh: () => undefined,
  useLiveReload: () => ({
    onReload: () => Promise.resolve(null),
    busy: false,
    failed: false,
    syncBit: 'LIVE 16:10',
  }),
}));

jest.mock('../Icon', () => ({
  __esModule: true,
  Icon: () => null,
  iconNames: [] as string[],
}));

import fs from 'fs';
import path from 'path';

import React from 'react';
import renderer from 'react-test-renderer';
import {Dimensions, SafeAreaView} from 'react-native';

import {AppHeader, ChildHeader, InvertedHeader, Screen} from '../primitives';
import {T} from '../T';

const ROOT = path.join(__dirname, '..', '..', '..');

const walk = (dir: string): string[] =>
  fs.readdirSync(dir, {withFileTypes: true}).flatMap(e => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (e.name === '__tests__' || e.name === 'dev') return [];
      return walk(p);
    }
    return /\.(ts|tsx)$/.test(e.name) && !/\.test\./.test(e.name) ? [p] : [];
  });

/**
 * `react-native`'s index exposes `useWindowDimensions` as a lazy getter that
 * requires its module on first read. Requiring the module directly here, while
 * the environment is alive, primes that cache — otherwise the first render
 * reaches for it after jest has torn the environment down, which fails with an
 * import-after-teardown error that has nothing to do with insets. (The hook
 * itself cannot be *called* here: it is a hook.)
 */
require('react-native/Libraries/Utilities/useWindowDimensions');

const WINDOW = {width: 412, height: 915, scale: 3, fontScale: 1};

const render = (node: React.ReactElement) => renderer.create(node);


/**
 * Every style object the tree actually resolved to.
 *
 * Walked from `toJSON()` rather than from `findAll`, because `findAll` walks
 * the fiber tree and reports a host element once per owning fiber: the same
 * header style came back twice, which would have made "applied once" pass for
 * "applied twice". `toJSON()` is the rendered tree, one node per element.
 */
const styleObjects = (
  tree: renderer.ReactTestRenderer,
): Array<Record<string, unknown>> => {
  const out: Array<Record<string, unknown>> = [];
  const flat = (v: unknown): void => {
    if (!v) return;
    if (Array.isArray(v)) return v.forEach(flat);
    if (typeof v === 'object') out.push(v as Record<string, unknown>);
  };
  const visit = (node: unknown): void => {
    if (!node || typeof node !== 'object') return;
    // `toJSON()` nests the props: a rendered element is
    // `{type, props: {style}, children}`.
    const n = node as {props?: {style?: unknown}; children?: unknown[]};
    flat(n.props?.style);
    (n.children ?? []).forEach(visit);
  };
  visit(tree.toJSON());
  return out;
};

/**
 * Every node after the body's own subtree — i.e. the shell's siblings below the
 * scroll view. Round 13 requires this to be empty: a drawn sibling there is the
 * white strip that used to cover the last rows.
 */
const tailAfterBody = (node: unknown, out: unknown[] = []): unknown[] => {
  if (!node || typeof node !== 'object') return out;
  const n = node as {children?: unknown[]};
  const kids = n.children ?? [];
  const idx = kids.findIndex(k => {
    const j = k as {props?: {style?: unknown}};
    const flat = (v: unknown): void => {
      if (!v) return;
      if (Array.isArray(v)) return v.forEach(flat);
      if (typeof v === 'object') {
        const s = v as {flexGrow?: unknown};
        if (s.flexGrow) found.push(true);
      }
    };
    found.length = 0;
    flat(j.props?.style);
    return found.length > 0;
  });
  if (idx >= 0) return kids.slice(idx + 1).map(k => (k as {type?: unknown}).type);
  for (const k of kids) {
    const deeper = tailAfterBody(k, out);
    if (deeper.length) return deeper;
  }
  return out;
};
const found: boolean[] = [];

describe('the safe area has one owner, and it renders without a SafeAreaView', () => {
  beforeEach(() => {
    jest
      .spyOn(Dimensions, 'get')
      .mockImplementation(() => WINDOW as ReturnType<typeof Dimensions.get>);
    // The real hook, so `useLayout` reads the frame's window and not the
    // preset's 750 x 1334.
    jest
      .spyOn(require('react-native'), 'useWindowDimensions')
      .mockReturnValue(WINDOW);
  });

  afterEach(() => jest.restoreAllMocks());

  it('renders a root screen with no SafeAreaView node anywhere', () => {
    const tree = render(
      <Screen title="Home" sub="LIVE 16:10">
        <T v="body">Home</T>
      </Screen>,
    );
    expect(tree.toJSON()).toBeTruthy();
    expect(tree.root.findAllByType(SafeAreaView)).toHaveLength(0);
  });

  it('applies the top inset once, in the header', () => {
    // 59 is the stubbed notch inset; the root header is the one place it is
    // added, so it appears exactly once on the way down and nowhere else.
    const tree = render(
      <Screen title="Home" sub="LIVE 16:10">
        <T v="body">Home</T>
      </Screen>,
    );
    const tops = styleObjects(tree).map(s => s.paddingTop);
    expect(tops.filter(t => t === 59)).toHaveLength(1);
    // And `Screen` itself is at zero, so the header is the only owner.
    expect(tops).not.toContain(59 * 2);
  });

  it('gives the child and inverted headers the same single inset', () => {
    // Through `AppHeader`, because that is the only caller and the only thing
    // that hands them the inset — the variants are not entitled to read it
    // themselves.
    //
    // The inverted header draws on ink and has its own 20 of padding
    // (`invertedPad`), so its top is that plus the inset: 79. What matters is
    // that it happens once, and that nothing else in the tree adds it.
    for (const [variant, expected] of [
      ['child', 59],
      ['inverted', 79],
    ] as const) {
      const tree = render(
        <AppHeader variant={variant} title="Scan" />,
      );
      expect(tree.root.findAllByType(SafeAreaView)).toHaveLength(0);
      const tops = styleObjects(tree).map(s => s.paddingTop);
      expect(tops.filter(t => t === expected)).toHaveLength(1);
      expect(tops.filter(t => t === 59 * 2)).toHaveLength(0);
    }
  });

  it('the variants themselves take the inset as a prop, never a hook', () => {
    // Rendered bare, with no `topInset`, they add nothing — which is the
    // proof that the inset is handed down from `AppHeader` and is not read
    // from the safe area a second time inside them.
    const child = render(<ChildHeader label="SCAN" onClose={() => {}} />);
    const inverted = render(<InvertedHeader title="Sheet" />);
    for (const tree of [child, inverted]) {
      expect(tree.root.findAllByType(SafeAreaView)).toHaveLength(0);
      expect(styleObjects(tree).map(s => s.paddingTop)).not.toContain(59);
    }
  });

  it('leaves the bottom clearance to Screen, once', () => {
    const tree = render(
      <Screen title="Home">
        <T v="body">Home</T>
      </Screen>,
    );
    // Round 13: the clearance is the body's own `paddingBottom` (so content
    // scrolls UNDER it, right to the border) and there is no drawn spacer
    // below the scroll view at all. A `height: 34` node anywhere in the tree
    // would be that old spacer covering the last rows.
    expect(styleObjects(tree).filter(s => s.height === 34)).toHaveLength(0);
    const bottoms = styleObjects(tree)
      .map(s => s.paddingBottom)
      .filter(v => typeof v === 'number');
    expect(bottoms.length).toBeGreaterThan(0);
  });

  it('draws nothing below the body at all', () => {
    // The strip the device showed was a sibling `View` under the scroll, in the
    // surface colour. `Screen` must end at its body (plus an explicit footer).
    const tree = render(
      <Screen title="Home">
        <T v="body">Home</T>
      </Screen>,
    );
    const after = tailAfterBody(tree.toJSON());
    expect(after).toHaveLength(0);
  });

  it('no screen file imports SafeAreaView directly', () => {
    // The half of the rule a render cannot see: a screen that wrapped itself
    // in one would add a second owner on a device with an inset, and on no
    // other. Checked by name because the import is what matters.
    const offenders = walk(path.join(ROOT, 'src', 'screens'))
      .concat(walk(path.join(ROOT, 'src', 'ui')))
      .filter(f => /SafeAreaView/.test(fs.readFileSync(f, 'utf8')))
      .map(f => path.relative(ROOT, f));
    expect(offenders).toEqual([]);
  });
});
