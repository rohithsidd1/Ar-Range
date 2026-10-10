import fs from 'fs';
import path from 'path';

import React from 'react';
import {Dimensions} from 'react-native';
import renderer from 'react-test-renderer';

import {
  HEADER_CAPTION_SIZE,
  HEADER_TITLE_SIZE,
  headerLineHeight,
} from '../primitives';
import {space} from '../../theme/tokens';
import {AppHeader, Screen} from '../primitives';
import {T} from '../T';

/**
 * ROUND 12 — "spacing did not land: screens bypass the shell".
 *
 * Round 11 put a 4 px header gap and a 16 px body top into the primitives and
 * the device showed neither: the first tile still touched the header hairline
 * and the title-to-caption distance was still about 14 px. Two causes, and this
 * round closes both.
 *
 *  1. Every screen rendered its own `<View><AppHeader/><ScrollView/></View>`,
 *     so `Screen`'s spacing never reached any of them. Nineteen screens now
 *     render through `Screen`, passing a different header through its `header`
 *     slot and a list through `list` + `contentPadding`.
 *
 *  2. The 4 px gap sat on top of the title's own line-height slack: a 24 pt
 *     title on a 30 line box, over a 13/18 caption, measured 14 px apart. The
 *     header now tightens its boxes to `fontSize + 4` and drops Android's font
 *     padding.
 *
 * The behavioural assertions render; the ownership ones read the tree, because
 * "no screen may own its shell" is a property of the source, not of a render.
 */

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
}));

jest.mock('../../platform', () => {
  const pressShape = () => () => ({});
  return {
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
  useAppData: () => ({unreadCount: 0, can: () => false}),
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

jest.mock('../Icon', () => ({
  __esModule: true,
  Icon: () => null,
  iconNames: [] as string[],
}));

const ROOT = path.join(__dirname, '..', '..', '..');
const SCREENS = path.join(ROOT, 'src', 'screens');
const PRIMITIVES = fs.readFileSync(
  path.join(__dirname, '..', 'primitives.tsx'),
  'utf8',
);

const WINDOW = {width: 412, height: 915, scale: 3, fontScale: 1};

const render = (node: React.ReactElement) => renderer.create(node);

/** Every style object the rendered tree resolved to (see round11 for why). */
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
    const n = node as {props?: {style?: unknown}; children?: unknown[]};
    flat(n.props?.style);
    (n.children ?? []).forEach(visit);
  };
  visit(tree.toJSON());
  return out;
};

/**
 * Every **text** style in the rendered tree, flattened: `<T>` passes the role
 * (which carries the size) and the override (which carries the box) as two
 * entries of one array, so they are merged here into the pairs a reader
 * actually sees.
 */
const textStyles = (
  tree: renderer.ReactTestRenderer,
): Array<Record<string, number | boolean>> => {
  const out: Array<Record<string, number | boolean>> = [];
  const visit = (node: unknown): void => {
    if (!node || typeof node !== 'object') return;
    const n = node as {
      type?: unknown;
      props?: {style?: unknown; children?: unknown[]};
      children?: unknown[];
    };
    if (typeof n.type === 'string' && n.type === 'Text' && n.props?.style) {
      const merged: Record<string, number | boolean> = {};
      const flat = (v: unknown): void => {
        if (!v) return;
        if (Array.isArray(v)) return v.forEach(flat);
        if (typeof v === 'object') Object.assign(merged, v);
      };
      flat(n.props.style);
      if (typeof merged.fontSize === 'number') out.push(merged);
    }
    (n.children ?? []).forEach(visit);
  };
  visit(tree.toJSON());
  return out;
};

/**
 * The screen files at the top of `src/screens` — the ones a navigator renders.
 * Sub-folders hold panels, forms and steps, and `dev/` is the Gallery board.
 */
const screenFiles = (): string[] =>
  fs
    .readdirSync(SCREENS, {withFileTypes: true})
    .filter(e => e.isFile() && e.name.endsWith('.tsx'))
    .map(e => e.name)
    .sort();

const read = (name: string): string =>
  fs.readFileSync(path.join(SCREENS, name), 'utf8');

beforeEach(() => {
  jest
    .spyOn(Dimensions, 'get')
    .mockImplementation(() => WINDOW as ReturnType<typeof Dimensions.get>);
  jest
    .spyOn(require('react-native'), 'useWindowDimensions')
    .mockReturnValue(WINDOW);
});

afterEach(() => jest.restoreAllMocks());

describe('round 12 #1 — every screen renders through Screen', () => {
  it('finds the screen files it means to check', () => {
    // If this drops the suite is auditing nothing.
    expect(screenFiles().length).toBeGreaterThanOrEqual(19);
  });

  it('gives every screen a Screen as its root', () => {
    const missing = screenFiles().filter(f => !/<Screen[\s<]/.test(read(f)));
    expect(missing).toEqual([]);
  });

  it('leaves no screen rendering its own scroll at the root', () => {
    // A root `<ScrollView>`/`<FlatList>`/`<SectionList>` is the bypass itself:
    // the body then belongs to the screen, so the shell's spacing never lands.
    const LIST_JSX = /<(ScrollView|FlatList|SectionList)[\s<]/;
    const offenders = screenFiles().filter(f => LIST_JSX.test(read(f)));
    // The only screens that may hold a list are the four that declare it
    // through `Screen`'s `list` mode, where the shell hands the padding down.
    expect(offenders.filter(f => !/<Screen\b[^>]*\blist\b/.test(read(f)))).toEqual(
      [],
    );
  });

  it('gives each converted screen a header through the shell', () => {
    // A screen that still hand-places `<AppHeader>` above its own body is the
    // same defect in the header slot's absence.
    const misplaced = screenFiles().filter(f => {
      const src = read(f);
      if (!/<AppHeader/.test(src)) return false;
      return !/header=\{/.test(src) && !/<Screen\b[^>]*\btitle=/.test(src);
    });
    expect(misplaced).toEqual([]);
  });

  it('documents the shell slots in the primitive', () => {
    expect(PRIMITIVES).toMatch(/header\?: React\.ReactNode;/);
    expect(PRIMITIVES).toMatch(/contentPadding\?: \{/);
    expect(PRIMITIVES).toMatch(/keyboard\?: boolean;/);
    expect(PRIMITIVES).toMatch(/bodyBottom\?: number;/);
  });
});

describe('round 12 #2 — the header boxes are fontSize + 4', () => {
  it('states the rule as a function of the font size', () => {
    expect(headerLineHeight(24)).toBe(28);
    expect(headerLineHeight(28)).toBe(32);
    expect(headerLineHeight(13)).toBe(17);
  });

  it('tightens the staff title to 28 on a 24 font', () => {
    expect(HEADER_TITLE_SIZE.staff).toBe(24);
    expect(headerLineHeight(HEADER_TITLE_SIZE.staff)).toBe(28);
    // The design's own `root` role is 24/30; the header is deliberately not.
    expect(HEADER_TITLE_SIZE.staff).not.toBe(24 + 6);
  });

  it('tightens the picker title to 32 on a 28 font', () => {
    expect(HEADER_TITLE_SIZE.picker).toBe(28);
    expect(headerLineHeight(HEADER_TITLE_SIZE.picker)).toBe(32);
  });

  it('renders the header at fontSize + 4, with no font padding', () => {
    const tree = render(<AppHeader title="Sheets" sub="Priya, Admin" />);
    // `<T>` resolves the size from the role and the override style supplies
    // only the box, so the two land in DIFFERENT style objects. Reading them
    // together is the only way to see the resolved pair — which is exactly
    // what the device measured at 14 px before this round.
    const resolved = textStyles(tree);
    const tightened = resolved.filter(
      s =>
        s.includeFontPadding === false &&
        typeof s.lineHeight === 'number' &&
        typeof s.fontSize === 'number',
    );
    expect(tightened.length).toBeGreaterThan(0);
    for (const style of tightened) {
      expect(style.lineHeight).toBe((style.fontSize as number) + 4);
    }
    // The staff title is the 28-on-24 pair the row named.
    expect(tightened.map(s => s.lineHeight)).toContain(
      headerLineHeight(HEADER_TITLE_SIZE.staff),
    );
  });

  it('keeps the 4 px column gap it tightened the boxes for', () => {
    const tree = render(<AppHeader title="Sheets" sub="Priya, Admin" />);
    expect(styleObjects(tree).map(s => s.gap)).toContain(space.x1);
  });

  it('applies the same rule to the caption', () => {
    expect(HEADER_CAPTION_SIZE.staff).toBe(13);
    const tree = render(<AppHeader title="Sheets" sub="Priya, Admin" />);
    const captions = textStyles(tree).filter(
      s =>
        s.includeFontPadding === false &&
        typeof s.lineHeight === 'number' &&
        s.fontSize === HEADER_CAPTION_SIZE.staff,
    );
    expect(captions.length).toBeGreaterThan(0);
    expect(captions.map(s => s.lineHeight)).toContain(
      headerLineHeight(HEADER_CAPTION_SIZE.staff),
    );
  });
});

describe('round 12 #3 — the body top is 16 on every screen, toolbar or not', () => {
  /**
   * The top padding of the scrolling body — a `contentContainerStyle` in scroll
   * mode, a `style` in list mode, both of which are read here.
   */
  const bodyTops = (tree: renderer.ReactTestRenderer): unknown[] => {
    const out: unknown[] = [];
    const flat = (v: unknown): void => {
      if (!v) return;
      if (Array.isArray(v)) return v.forEach(flat);
      if (typeof v === 'object') {
        const s = v as {paddingTop?: unknown};
        if ('paddingTop' in s) out.push(s.paddingTop);
      }
    };
    const visit = (node: unknown): void => {
      if (!node || typeof node !== 'object') return;
      const n = node as {
        props?: {style?: unknown; contentContainerStyle?: unknown};
        children?: unknown[];
      };
      flat(n.props?.style);
      flat(n.props?.contentContainerStyle);
      (n.children ?? []).forEach(visit);
    };
    visit(tree.toJSON());
    return out;
  };

  it('pads 16 with no toolbar', () => {
    const tree = render(
      <Screen title="Sheets">
        <></>
      </Screen>,
    );
    expect(bodyTops(tree)).toContain(space.x4);
  });

  it('drops the body top when a toolbar carries it, so the gap is never 28', () => {
    // Round 13: the same rule, expressed as `BodyTop`'s `flush` prop rather
    // than as a branch on the body's padding. With a toolbar the toolbar IS the
    // first element under the hairline and carries its own 16, so the wrapper
    // stands aside instead of adding a second.
    const plain = render(
      <Screen title="Sheets">
        <T v="body">first</T>
      </Screen>,
    );
    expect(bodyTops(plain)).toContain(space.x4);

    const withToolbar = render(
      // `toolbar` takes the CONTENT; `Screen` wraps it in `Toolbar` itself, so
      // the 16 above / 12 below are the primitive's.
      <Screen title="Sheets" toolbar={<T v="body">tabs</T>}>
        <T v="body">first</T>
      </Screen>,
    );
    // The 16 under the hairline is the toolbar's alone: `BodyTop` rendered an
    // EMPTY style object (`bodyTopFlush`), which is the whole assertion — a
    // second 16 here would be the wrapper and the toolbar stacking.
    // Exactly one 16 under the hairline — the toolbar's. A second would be the
    // wrapper and the toolbar stacking.
    expect(bodyTops(withToolbar).filter(v => v === space.x4)).toHaveLength(1);
    // The toolbar's own 16 is present, so the gap did not simply disappear.
    expect(bodyTops(withToolbar)).toContain(space.x4);
    // `|| embedded` as well as `hasToolbar`: an embedded child has no header
    // hairline of its own, and its host's toolbar already carries the 12 below
    // the sub-tab chips — so the child's own 16 stood down too.
    expect(PRIMITIVES).toMatch(/<BodyTop flush=\{hasToolbar \|\| embedded\}>/);
    expect(PRIMITIVES).toMatch(/bodyTopFlush: \{\}/);
  });

  it('gives the toolbar 16 above and 12 below', () => {
    const toolbar = PRIMITIVES.match(/toolbar: \{[^}]*\}/)![0];
    expect(toolbar).toMatch(/paddingTop: space\.x4/);
    expect(toolbar).toMatch(/paddingBottom: space\.x3/);
  });

  it('hands a virtualised list the same padding on its content container', () => {
    // A list cannot take the shell's padding on a wrapper: that pads the
    // **viewport**, which neither scrolls away nor lets the first row clear the
    // hairline. So the shell clones it onto the list's own
    // `contentContainerStyle` — and the wrapper box stays flush, which is why
    // the 16 is NOT in the tree's `style` objects at all.
    const tree = render(
      <Screen
        list
        contentPadding={{horizontal: 20, bottom: 24}}>
        <ListProbe />
      </Screen>,
    );
    const list = findNode(tree.toJSON(), 'ListProbe');
    expect(list).not.toBeNull();
    const pad = (list!.props as {contentContainerStyle?: unknown})
      .contentContainerStyle;
    // The list's own (absent) padding first, so a screen that sets its own
    // keeps it and the shell's lands after it.
    //
    // Round 13: only the bottom reaches here — it has to, because it has to
    // scroll with the content. The top is `BodyTop`'s job, so a list branch
    // cannot forget it.
    expect(pad).toEqual([undefined, {paddingHorizontal: 20, paddingBottom: 24}]);
    // And the top still lands, on the wrapper around the list itself.
    expect(bodyTops(tree)).toContain(space.x4);
  });
});

/**
 * A stand-in for a `FlatList`, as a host element name — a string type renders
 * to the test tree, so the `contentContainerStyle` the shell cloned onto it is
 * observable without a virtualised list in a unit test.
 */
const ListProbe = 'ListProbe' as unknown as React.FC;

/** The first node of the given host type in the rendered tree. */
const findNode = (
  node: unknown,
  type: string,
): {props: Record<string, unknown>} | null => {
  if (!node || typeof node !== 'object') return null;
  const n = node as {type?: unknown; props?: unknown; children?: unknown[]};
  if (n.type === type) return {props: (n.props ?? {}) as Record<string, unknown>};
  for (const child of n.children ?? []) {
    const hit = findNode(child, type);
    if (hit) return hit;
  }
  return null;
};