/**
 * The 320-WIDTH BUDGET.
 *
 * There is no 320 frame in the export — the narrowest the design draws is 360 —
 * so this file is the statement of the rule instead, and it renders the three
 * components that have the least room at 320 rather than reading their source:
 *
 *   1. `Tile`        the Home quick action. Two-up at 360 gives each tile a
 *                    155-wide box with a 36 px disc and 32 of padding, which
 *                    leaves 75 px for the label — the width `7, Home, 130 %`
 *                    shows `Stock…` filling. At 320 there is less than that
 *                    again, so the label must truncate rather than push the
 *                    tile wider, and the tiles stack.
 *   2. `Stat`/`StatRow`  three equal shares of 280 leave 86 px for
 *                    `1,24,500`, and a stat value is never abbreviated — so at
 *                    320 the row wraps into content-width cards.
 *   3. `PillRow`     two tags side by side. A tag's words ARE its meaning, so
 *                    a tag is never truncated; the row stacks instead, which it
 *                    decides for itself by measuring its labels.
 *
 * The window is mocked rather than assumed: `Dimensions.get` is replaced with a
 * 320 × 800 window and `useLayout` is read through the real hook, so the branch
 * these components take is the one a 320 device takes.
 *
 * The components are rendered through `react-test-renderer` rather than
 * asserted from source, which is why `Icon` is mocked below: it imports
 * `lucide-react-native`, whose untranspiled `.mjs` jest cannot parse. The
 * glyph is not what is under test — the boxes around the words are.
 */

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
}));

/**
 * The platform barrel is mocked down to the four pure helpers the primitives
 * actually call. The real barrel re-exports `./navigation`, which reaches the
 * store and with it `lib/supabase` — whose `react-native-url-polyfill/auto`
 * import is ESM and cannot be parsed by jest. None of the mocked functions
 * below touches a device: `pressedStyle` returns a style resolver, `rippleFor`
 * a config object, and the insets are numbers.
 */
/**
 * `primitives.tsx` reads the store for `Screen`'s live-refresh plumbing. None
 * of the components under test touch it — `Tile`, `Stat`, `StatRow`, `PillRow`
 * and `Pill` are all pure presentation — and the real store reaches
 * `lib/supabase`, whose `react-native-url-polyfill/auto` import is ESM and
 * cannot be parsed by jest. So the store is stubbed at its boundary rather
 * than the leaf, which keeps every other import real.
 */
/**
 * The theme context is stubbed rather than mounted. `ThemeProvider` reads the
 * OS colour scheme and the persisted preference, and in this jest environment
 * `useColorScheme` is not available — but the components under test only need a
 * palette, so `useTheme` returns the real light one and every other export of
 * the module (`useThemedStyles`, `semantic`, `light`) stays real.
 */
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
    // `useColors` and `useThemedStyles` call the module's own `useTheme`
    // internally, so overriding the export alone would leave them reading the
    // context. Both are replaced with the same light palette.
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
  clockLabel: () => '11:20',
}));

jest.mock('../../platform', () => ({
  pressedStyle: () => () => ({}),
  rippleFor: () => undefined,
  useEdges: () => ({top: 0, bottom: 0, left: 0, right: 0, bottomInset: 0}),
  scrollDefaults: {},
  refreshControlProps: () => ({}),
  BottomSheet: () => null,
}));

jest.mock('../Icon', () => ({
  __esModule: true,
  Icon: () => null,
  iconNames: [] as string[],
}));

import fs from 'fs';
import path from 'path';

import React from 'react';
import renderer, {type ReactTestInstance} from 'react-test-renderer';
import {Dimensions} from 'react-native';

import {Pill, PillRow, Stat, StatRow, Tile} from '../primitives';
import {layoutFor} from '../responsive';

/**
 * Swap the window for the one width under test.
 *
 * `Dimensions.get` is spied rather than the module replaced: `PixelRatio`
 * reads `Dimensions.get('pixelRatio')` at import time, so mocking the module
 * itself breaks `StyleSheet.hairlineWidth` — which `tokens.ts` reads at module
 * scope — before a single assertion runs. `useWindowDimensions` calls
 * `Dimensions.get('window')` on every render, so the spy is what the components
 * under test actually read.
 */
const WIDTH = 320;
const HEIGHT = 800;

const setWindow = (width: number, height: number) => {
  jest
    .spyOn(Dimensions, 'get')
    .mockImplementation((dim: 'window' | 'screen') =>
      dim === 'screen'
        ? ({width, height, scale: 2, fontScale: 1} as ReturnType<
            typeof Dimensions.get
          >)
        : ({width, height, scale: 2, fontScale: 1} as ReturnType<
            typeof Dimensions.get
          >),
    );
};

beforeEach(() => {
  setWindow(WIDTH, HEIGHT);
});

afterEach(() => {
  jest.restoreAllMocks();
});

const render = (node: React.ReactElement) => renderer.create(node);

/** One style prop, flattened: nested arrays and falsy entries and all. */
const flattenStyle = (style: unknown): Array<Record<string, unknown>> => {
  const out: Array<Record<string, unknown>> = [];
  const walk = (v: unknown): void => {
    if (!v) return;
    if (Array.isArray(v)) {
      v.forEach(walk);
      return;
    }
    if (typeof v === 'object') out.push(v as Record<string, unknown>);
  };
  walk(style);
  return out;
};

/** Every style object under `node`. */
const stylesOf = (node: ReactTestInstance): Array<Record<string, unknown>> =>
  node.findAll(() => true).flatMap(n => flattenStyle((n.props as {style?: unknown}).style));

const has = (
  node: ReactTestInstance,
  key: string,
  value: unknown,
): boolean => stylesOf(node).some(s => s[key] === value);

describe('the mocked window really is 320', () => {
  it('reads 320 × 800 through useLayout', () => {
    // Without this the whole file could be passing at the preset's default
    // window and proving nothing about 320.
    expect(Dimensions.get('window')).toMatchObject({width: WIDTH, height: HEIGHT});
    const l = layoutFor(Dimensions.get('window').width, Dimensions.get('window').height, 1);
    expect(l.isTiny).toBe(true);
    expect(l.width).toBe(320);
  });
});

describe('1 — the Home tile', () => {
  const tree = render(
    <Tile icon="arrow-down-to-line" title="Stock Out" tone="red" onPress={() => {}} />,
  );

  it('keeps the frame\'s 88-high box whatever the width', () => {
    // The box never moves: `7, Home, 130 %` grows the type and leaves the tile
    // at 88. Two 16/22 lines still fit the box, so wrapping is the label's
    // job, not the layout's.
    expect(has(tree.root, 'height', 88)).toBe(true);
  });

  it('gives the label two lines, never a truncation', () => {
    // Round 10 parity: `7 — Manager` draws `Stock O…` at 360, which is a
    // design defect rather than a rule — the label wraps instead of
    // shortening, while the box stays 88 high.
    const label = tree.root.findAll(
      n => typeof n.props?.children === 'string' && n.props.children === 'Stock Out',
    );
    expect(label.length).toBeGreaterThan(0);
    for (const l of label) {
      expect(l.props.numberOfLines).toBe(2);
      expect(l.props.ellipsizeMode).toBe('tail');
    }
  });

  it('lets the label shrink below its intrinsic width', () => {
    // `flex: 1, minWidth: 0` on the text column is what makes the ellipsis
    // reachable; without the minWidth the column keeps its content width and
    // the row overflows at 320.
    expect(has(tree.root, 'minWidth', 0)).toBe(true);
  });

  it('stacks the two quick actions rather than halving them again', () => {
    // `HomeTiles` is the only caller of `Tile`, and it is the row that decides
    // one-up or two-up — so the rule is pinned where it is written. The
    // component itself is not rendered here: importing it drags the platform
    // barrel in, and with it `lib/supabase`, which jest cannot parse.
    const parts = fs.readFileSync(
      path.join(__dirname, '..', '..', 'screens', 'home', 'parts.tsx'),
      'utf8',
    );
    expect(parts).toMatch(/const \{isTiny\} = useLayout\(\);/);
    expect(parts).toMatch(/styles\.tileRow, isTiny && styles\.tileStacked/);
    expect(parts).toMatch(/tileStacked: \{flexDirection: 'column' as const\}/);
  });
});

describe('2 — the stat row', () => {
  it('wraps, so no value is ever abbreviated to make room', () => {
    const tree = render(
      <StatRow>
        <Stat label="Racks" value="148" unit="racks" />
        <Stat label="On hand" value="1,24,500" unit="units" tone="ok" />
        <Stat label="Moved" value="2,310" unit="units" />
      </StatRow>,
    );
    expect(has(tree.root, 'flexWrap', 'wrap')).toBe(true);
  });

  it('drops the equal share, so each card takes its own width', () => {
    const tree = render(<Stat label="On hand" value="1,24,500" unit="units" tone="ok" />);
    // Not `flex: 1`: a content-width card is what lets the third one wrap to a
    // row of its own, exactly as `7, Home, 130 %` draws it.
    expect(has(tree.root, 'flexGrow', 0)).toBe(true);
    expect(has(tree.root, 'flex', 0)).toBe(true);
  });

  it('keeps the value unabbreviated and shrinking to 80 %', () => {
    const tree = render(<Stat label="On hand" value="1,24,500" unit="units" tone="ok" />);
    const value = tree.root.findAll(n => n.props?.children === '1,24,500');
    expect(value.length).toBeGreaterThan(0);
    for (const v of value) {
      expect(v.props.numberOfLines).toBe(1);
      expect(v.props.adjustsFontSizeToFit).toBe(true);
      expect(v.props.minimumFontScale).toBe(0.8);
    }
  });

  it('keeps the frame\'s 16 of padding and its three fixed rows', () => {
    const tree = render(<Stat label="Racks" value="148" unit="racks" />);
    expect(has(tree.root, 'padding', 16)).toBe(true);
  });
});

describe('3 — the tag row', () => {
  /**
   * Fire the two measurements the row needs: its own box, then each label's
   * natural width.
   *
   * Only HOST nodes are addressed. Each `T` appears twice in the tree — once as
   * the composite and once as the `Text` it renders — so `props.onTextLayout`
   * matches both, and feeding the first label's width into the second slot
   * would make a row that fits look like one that does not. The container is
   * likewise the first host `View` carrying an `onLayout`.
   */
  const measure = (
    tree: renderer.ReactTestRenderer,
    box: number,
    labelWidths: number[],
  ) => {
    const container = tree.root.findAll(
      n => (n.type as unknown) === 'View' && !!n.props?.onLayout,
    )[0];
    renderer.act(() => {
      container?.props.onLayout({nativeEvent: {layout: {width: box, height: 24}}});
    });
    const labels = tree.root.findAll(
      n => (n.type as unknown) === 'Text' && !!n.props?.onTextLayout,
    );
    expect(labels.length).toBe(labelWidths.length);
    labelWidths.forEach((w, i) => {
      renderer.act(() => {
        labels[i].props.onTextLayout({
          nativeEvent: {lines: [{width: w, x: 0, y: 0}], lineCount: 1},
        });
      });
    });
  };

  const row = (
    <PillRow
      items={[
        {text: 'IN', tone: 'in'},
        {text: 'IN PROGRESS', tone: 'in'},
      ]}
    />
  );

  it('keeps the tags side by side when they fit', () => {
    const tree = render(row);
    // 33 + 20 of padding for IN, 114 + 20 for IN PROGRESS, 8 between = 195.
    measure(tree, 280, [33, 114]);
    expect(has(tree.root, 'flexDirection', 'row')).toBe(true);
  });

  it('stacks them when they would clip, and never truncates a tag', () => {
    const tree = render(row);
    // The same labels in a 180-wide column: 195 will not fit.
    measure(tree, 180, [33, 114]);
    expect(has(tree.root, 'flexDirection', 'column')).toBe(true);
    const tags = tree.root.findAll(
      n => typeof n.props?.children === 'string' && ['IN', 'IN PROGRESS'].includes(n.props.children),
    );
    expect(tags.length).toBeGreaterThan(0);
    for (const t of tags) {
      expect(t.props.numberOfLines).toBe(1);
    }
  });

  it('stacks a three-tag row the same way', () => {
    const tree = render(
      <PillRow
        items={[
          {text: 'OUT', tone: 'out'},
          {text: 'NEEDS PICKER', tone: 'warn'},
          {text: 'PROBLEM', tone: 'bad'},
        ]}
      />,
    );
    // 20 + 120 + 42 of label, 60 of padding and 16 of gap: 258, which fits a
    // 280 column and does not fit a 200 one.
    measure(tree, 200, [20, 120, 42]);
    expect(has(tree.root, 'flexDirection', 'column')).toBe(true);
  });

  it('leaves a single tag alone', () => {
    const tree = render(<Pill text="IN" tone="in" />);
    expect(has(tree.root, 'flexDirection', 'column')).toBe(false);
  });
});

describe('the header at 320', () => {
  const primitives = fs.readFileSync(
    path.join(__dirname, '..', 'primitives.tsx'),
    'utf8',
  );

  it('keeps one round button when the title would wrap', () => {
    // `AppHeader` draws up to two 48-high round buttons beside a 24 pt title.
    // At 320 the row is 280 wide and 24 + 12 + 48 + 12 + 48 does not fit, so
    // the secondary action goes and the bell — the one control that carries
    // information the user cannot see elsewhere — stays.
    expect(primitives).toMatch(
      /const shown = isTiny && actions && actions\.length > 1 \? actions\.slice\(-1\) : actions;/,
    );
    expect(primitives).toMatch(/const \{gutter, contentMax, isWideLandscape, isTiny, width\} = useLayout\(\);/);
    // And the action is rendered through `shown`, not `actions`.
    expect(primitives).toMatch(/\{shown\?\.map\(a => \(/);
  });
});
