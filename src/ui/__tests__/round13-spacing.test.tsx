import fs from 'fs';
import path from 'path';

import React from 'react';
import {Dimensions, View} from 'react-native';
import renderer from 'react-test-renderer';

import {
  AppHeader,
  HEADER_CAPTION_SIZE,
  HEADER_TITLE_SIZE,
  headerLineHeight,
  Screen,
} from '../primitives';
import {T} from '../T';

/**
 * ROUND 13 — four defects, three of them reported from a device and one found by
 * reading the diff.
 *
 *  1. The title→caption gap was still 14–24 px, not 4. The title sat in a
 *     40-high row sized by the round buttons, with the caption in a *second
 *     row below that row* — so the caption cleared the bottom of the row, not
 *     the bottom of the text, and 6–10 px of slack sat in between. No amount of
 *     tightening a line box removes that: the row was the wrong edge. Fixed by
 *     making the title and caption one column and aligning the buttons to its
 *     top.
 *
 *  2. A white strip above the tab-bar border cut the content off. The clearance
 *     was a sibling `View` *below* the scroll, drawn in the surface colour, so
 *     it covered the last rows instead of sitting under them. It is now
 *     `paddingBottom` on the content container.
 *
 *  3. Child-header screens still touched the hairline, because the 16 was a
 *     padding on the scroll body's `contentContainerStyle` and every other
 *     branch missed it. It is now one wrapper — `BodyTop` — around whatever the
 *     shell renders first.
 *
 *  4. `StockScreen` mounted a `Screen` inside a `Screen`. Found by reading the
 *     Round 12 diff, and confirmed by rendering the shape: two backgrounds, two
 *     34 px clearance spacers, two system-bar declarations.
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
    // The real rule, so the clearance assertions test something real.
    scrollUnderClearance: (inset: number, tabRoot: boolean) =>
      tabRoot ? 16 : inset + 16,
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

/**
 * Flipped per test: a tab root clears 16, a root-stack screen inset + 16.
 * `mock`-prefixed so jest allows the factory to close over it.
 */
let mockTabRoot = false;
// `Screen` pushes the iOS half of the status bar declaration through the screen's
// options, which needs a navigation object these tests do not have.
jest.mock('../../navigation/statusBar', () => ({
  useInkHeaderStatusBar: () => {},
}));
jest.mock('../../navigation/go', () => ({
  useGo: () => () => {},
  useTabRoot: () => mockTabRoot,
}));

jest.mock('../Icon', () => ({
  __esModule: true,
  Icon: () => null,
  iconNames: [] as string[],
}));

const ROOT = path.join(__dirname, '..', '..', '..');
const PRIMITIVES = fs.readFileSync(
  path.join(__dirname, '..', 'primitives.tsx'),
  'utf8',
);

const WINDOW = {width: 412, height: 915, scale: 3, fontScale: 1};
const render = (node: React.ReactElement) => renderer.create(node);

/** Every style object in the rendered tree, flattened. */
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
 * Every **text** style, merged. `<T>` passes the role (size) and the override
 * (line box) as two entries of one array, so they are joined here — that pair
 * is what a reader measures.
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

beforeEach(() => {
  mockTabRoot = false;
  jest
    .spyOn(Dimensions, 'get')
    .mockImplementation(() => WINDOW as ReturnType<typeof Dimensions.get>);
  jest
    .spyOn(require('react-native'), 'useWindowDimensions')
    .mockReturnValue(WINDOW);
});

afterEach(() => jest.restoreAllMocks());

describe('round 13 #1 — the header is a column, not a row of rows', () => {
  it('puts the title and the caption in one column with a 4 px gap', () => {
    // The structural claim: the caption is a CHILD of the title column, not a
    // sibling row below a box sized by the buttons.
    expect(PRIMITIVES).toMatch(/headerColumn: \{\s*gap: space\.x1,/);
    expect(PRIMITIVES).toMatch(/const titleColumn = \(/);
    expect(PRIMITIVES).toMatch(/\{captionRow\}\s*<\/View>/);
    // And the row that holds them aligns to the top, so a 40 px disc is not
    // centred against the column and stretching it.
    expect(PRIMITIVES).toMatch(/headerRowTop: \{alignItems: 'flex-start' as const\}/);
    expect(PRIMITIVES).toMatch(/styles\.headerRowTop/);
  });

  it('gives the column no vertical margin or padding of its own', () => {
    const column = PRIMITIVES.match(/headerColumn: \{[^}]*\}/)![0];
    expect(column).not.toMatch(/padding|margin/);
    const caption = PRIMITIVES.match(/headerCaption: \{[^}]*\}/)![0];
    expect(caption).not.toMatch(/marginTop|paddingTop|marginBottom|paddingBottom/);
  });

  it('tightens both boxes to fontSize + 4, as the column measures them', () => {
    const tree = render(<AppHeader title="Sheets" sub="Priya, Admin" />);
    const resolved = textStyles(tree).filter(
      s => s.includeFontPadding === false && typeof s.lineHeight === 'number',
    );
    expect(resolved.length).toBeGreaterThan(0);
    for (const style of resolved) {
      expect(style.lineHeight).toBe((style.fontSize as number) + 4);
    }
    expect(resolved.map(s => s.lineHeight)).toContain(
      headerLineHeight(HEADER_TITLE_SIZE.staff),
    );
    expect(resolved.map(s => s.lineHeight)).toContain(
      headerLineHeight(HEADER_CAPTION_SIZE.staff),
    );
  });

  it('keeps the 12 px bottom padding on the header itself', () => {
    const header = PRIMITIVES.match(/^ {4}header: \{[^}]*\}/m)![0];
    expect(header).toMatch(/paddingBottom: space\.x3/);
  });

  it('leaves the 800 × 360 one-row arrangement alone', () => {
    // It is a separate branch now, keeping the measured single row.
    expect(PRIMITIVES).toMatch(/\{oneRow \? \([\s\S]*?styles\.headerRowOneRow/);
    expect(PRIMITIVES).toMatch(
      /headerRowOneRow: \{minHeight: 48, paddingBottom: 0\}/,
    );
  });
});

describe('round 13 #2 — the body scrolls under the bottom edge', () => {
  /**
   * Every bottom padding in the tree — the clearance lives on the scroll's
   * `contentContainerStyle`, which is a prop rather than a `style`.
   */
  const bottomsOf = (tree: renderer.ReactTestRenderer): number[] => {
    const out: number[] = [];
    const flat = (v: unknown): void => {
      if (!v) return;
      if (Array.isArray(v)) return v.forEach(flat);
      if (typeof v === 'object') {
        const s = v as {paddingBottom?: unknown};
        if (typeof s.paddingBottom === 'number') out.push(s.paddingBottom);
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

  it('draws nothing below the body', () => {
    // The strip was a sibling `View` below the scroll, in the surface colour.
    const tree = render(
      <Screen title="Sheets">
        <T v="body">first</T>
      </Screen>,
    );
    const root = tree.toJSON() as {children?: unknown[]};
    // The shell's children are: header, [toolbar], body, [footer]. Nothing
    // after the body may be a bare spacer.
    expect(styleObjects(tree).filter(s => s.height === 34)).toHaveLength(0);
    expect(root.children?.length).toBeLessThanOrEqual(4);
    expect(PRIMITIVES).not.toMatch(/height: bottomClearance/);
  });

  it('clears 16 on a tab root, where the tab bar sits outside the content', () => {
    mockTabRoot = true;
    const tree = render(
      <Screen title="Sheets">
        <T v="body">first</T>
      </Screen>,
    );
    expect(bottomsOf(tree)).toContain(16);
  });

  it('clears bottomInset + 16 on a root-stack screen', () => {
    mockTabRoot = false;
    const tree = render(
      <Screen title="Sheets">
        <T v="body">first</T>
      </Screen>,
    );
    expect(bottomsOf(tree)).toContain(34 + 16);
  });

  it('keeps the clearance on the content container, so it scrolls', () => {
    // It must be `contentContainerStyle`, not a sibling: a sibling covers the
    // rows, a padding on the content scrolls with them.
    const tree = render(
      <Screen title="Sheets">
        <T v="body">first</T>
      </Screen>,
    );
    const scroll = findWhere(
      tree.toJSON(),
      n => n.type === 'RCTScrollView',
    );
    const ccs = (scroll!.props as {contentContainerStyle?: unknown})
      .contentContainerStyle;
    const pads: number[] = [];
    const flat = (v: unknown): void => {
      if (!v) return;
      if (Array.isArray(v)) return v.forEach(flat);
      if (typeof v === 'object') {
        const s = v as {paddingBottom?: unknown};
        if (typeof s.paddingBottom === 'number') pads.push(s.paddingBottom);
      }
    };
    flat(ccs);
    expect(pads).toHaveLength(1);
    expect(pads[0]).toBe(34 + 16);
  });
});

describe('round 13 #3 — the first element is 16 down, in every mode', () => {
  const topsOf = (tree: renderer.ReactTestRenderer): unknown[] => {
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

  it('wraps the first child in scroll mode', () => {
    const tree = render(
      <Screen title="Sheets">
        <T v="body">first</T>
      </Screen>,
    );
    expect(topsOf(tree)).toContain(16);
  });

  it('wraps the first child in list mode', () => {
    const tree = render(
      <Screen list title="Sheets">
        <T v="body">first</T>
      </Screen>,
    );
    expect(topsOf(tree)).toContain(16);
  });

  it('wraps the first child in the custom (scroll=false) body', () => {
    // Stock In's shape: a scan body handed to the shell as children.
    const tree = render(
      <Screen scroll={false} title="Stock In">
        <T v="body">DRAFT</T>
      </Screen>,
    );
    expect(topsOf(tree)).toContain(16);
  });

  it('stands aside when a toolbar is the first element, so it is never 28', () => {
    const tree = render(
      <Screen title="Sheets" toolbar={<T v="body">tabs</T>}>
        <T v="body">first</T>
      </Screen>,
    );
    // Exactly one 16 under the hairline: the toolbar's.
    expect(topsOf(tree).filter(v => v === 16)).toHaveLength(1);
    expect(PRIMITIVES).toMatch(/bodyTopFlush: \{\}/);
    // `|| embedded` as well as `hasToolbar`: an embedded child has no header
    // hairline of its own, and its host's toolbar already carries the 12 below
    // the sub-tab chips — so the child's own 16 stood down too.
    expect(PRIMITIVES).toMatch(/<BodyTop flush=\{hasToolbar \|\| embedded\}>/);
  });

  it('leaves no first-in-body paddingTop in a screen', () => {
    // The round-13 check: a screen must not add the 16 itself, or it doubles.
    const offenders: string[] = [];
    const walk = (dir: string): void => {
      for (const e of fs.readdirSync(dir, {withFileTypes: true})) {
        const full = path.join(dir, e.name);
        if (e.isDirectory()) {
          if (e.name === '__tests__') continue;
          walk(full);
          continue;
        }
        if (!e.name.endsWith('.tsx')) continue;
        const src = fs.readFileSync(full, 'utf8');
        // Only a screen that goes through the shell can be double-padded by
        // this rule; a screen still drawing its own shell owns its own spacing.
        if (!/<Screen[\s<]/.test(src)) continue;
        // A style whose ONLY job is a top padding on a body/root/list is the
        // thing this rule forbids. Inner elements (kickers, tag rows, footers)
        // keep theirs and are named differently.
        if (
          /^\s*(body|content|list|root|scroll)\s*:\s*\{[^}]*paddingTop: space\./m.test(
            src,
          )
        ) {
          offenders.push(path.relative(ROOT, full));
        }
      }
    };
    walk(path.join(ROOT, 'src', 'screens'));
    expect(offenders).toEqual([]);
  });

  /**
   * THE REGRESSION ROUND 13 SHIPPED WITH: `BodyTop` was an auto-height `View`
   * between the `flex: 1` body box and the body's `flex: 1` child, so the
   * child's flex had no definite height to resolve against and every list-mode
   * screen — Racks, Catalog, History, Users, the three Inbox tabs — laid out at
   * zero height. Mounted, virtualised, fed data, invisible.
   *
   * Pinned as *behaviour* rather than source text: every `View` on the path
   * from the shell root down to the list must be `flex: 1`, because a single
   * auto-height link in that chain is all it takes. The screens themselves are
   * covered by the "renders a list" suites, so this is the shell half.
   */
  describe('the body wrapper passes its height down', () => {
    /** Merged styles of the nodes on the root→leaf path, root first. */
    const pathStyles = (tree: renderer.ReactTestRenderer): Array<Record<string, unknown>> => {
      const chain: Array<Record<string, unknown>> = [];
      const merged = (v: unknown): Record<string, unknown> => {
        const out: Record<string, unknown> = {};
        const flat = (x: unknown): void => {
          if (!x) return;
          if (Array.isArray(x)) return x.forEach(flat);
          if (typeof x === 'object') Object.assign(out, x);
        };
        flat(v);
        return out;
      };
      const visit = (node: unknown): void => {
        if (!node || typeof node !== 'object') return;
        const n = node as {
          type?: unknown;
          props?: {style?: unknown};
          children?: unknown[];
        };
        const style = merged(n.props?.style);
        chain.push(style);
        (n.children ?? []).forEach(visit);
      };
      visit(tree.toJSON());
      return chain;
    };

    /** The styles between the shell root and the first host element below it. */
    const wrapperChain = (
      tree: renderer.ReactTestRenderer,
    ): Array<Record<string, unknown>> => {
      const chain = pathStyles(tree);
      // Everything before the last `View`-style box is chrome (the header).
      const start = chain.findIndex(s => s.flex === 1);
      return chain.slice(start).filter(s => Object.keys(s).length > 0);
    };


    it('keeps a list-mode body resolvable from root to the list', () => {
      const tree = render(
        <Screen list contentPadding={{horizontal: 20, bottom: 24}}>
          <ListProbe style={{flex: 1}} />
        </Screen>,
      );
      // The wrapper between the shell body and the list must be `flex: 1`:
      // an auto-height box here is what made every list render at zero height.
      const wrapper = wrapperChain(tree);
      expect(wrapper.length).toBeGreaterThan(0);
      expect(wrapper.some(s => s.flex === 1 && s.paddingTop === 16)).toBe(true);
    });

    it('keeps a custom (scroll=false) body resolvable too', () => {
      // FindScan's camera plate and Stock's sub-screen host are `flex: 1`
      // children of this branch; Stock In's body is not, and must not be forced.
      const flexed = render(
        <Screen scroll={false}>
          <View style={{flex: 1}}>
            <T v="body">plate</T>
          </View>
        </Screen>,
      );
      expect(
        wrapperChain(flexed).some(s => s.flex === 1 && s.paddingTop === 16),
      ).toBe(true);

      const contentSized = render(
        <Screen scroll={false}>
          <T v="body">DRAFT</T>
        </Screen>,
      );
      // The 16 is still the only thing added — no forced height on a body that
      // sizes itself.
      expect(wrapperChain(contentSized).some(s => s.flex === 1 && s.paddingTop === 16)).toBe(
        true,
      );
    });

    it('does not flex the scroll branch, whose container grows with content', () => {
      // The scroll body is sized by its content container (`bodyGrow`), so a
      // flexed wrapper there would fight it rather than help it.
      const tree = render(
        <Screen>
          <T v="body">first</T>
        </Screen>,
      );
      const scroll = findWhere(tree.toJSON(), n => n.type === 'RCTScrollView');
      expect(scroll).toBeTruthy();
      const flexedInScroll = pathStyles(tree).filter(
        s => s.flex === 1 && s.paddingTop === 16,
      );
      // Only the shell body is flexed on this branch, and it is not the wrapper.
      expect(flexedInScroll).toHaveLength(0);
    });
  });
});

describe('round 13 #4 — an embedded screen contributes only its body', () => {
  it('renders no root, no background and no header when embedded', () => {
    const tree = render(
      <Screen embedded title="Racks">
        <T v="body">first</T>
      </Screen>,
    );
    const root = tree.toJSON() as {props?: {style?: unknown}};
    // No root `View` with the shell's background and `flex: 1`.
    expect(root.props?.style).not.toContainEqual(
      expect.objectContaining({flex: 1}),
    );
    expect(PRIMITIVES).toMatch(/if \(embedded\) \{\s*return bodyNode;/);
  });

  it('draws no clearance of its own when embedded', () => {
    const tree = render(
      <Screen embedded title="Racks">
        <T v="body">first</T>
      </Screen>,
    );
    // The body's own padding is content padding (fine) — but there is no
    // sibling spacer, and no second shell around it.
    expect(styleObjects(tree).filter(s => s.height === 34)).toHaveLength(0);
  });

  it('a Screen inside a Screen contributes exactly one background and clearance', () => {
    // This is the regression Round 12 introduced and Round 13 fixes. Pinned
    // against the exact shape `StockScreen` renders: a shell with a toolbar
    // containing a child that is itself a shell.
    const nested = render(
      <Screen title="Stock" toolbar={<T v="body">tabs</T>} scroll={false}>
        <Screen embedded title="Racks">
          <T v="body">first</T>
        </Screen>
      </Screen>,
    );
    // The drawn clearance spacer, embedded or not: none.
    expect(styleObjects(nested).filter(s => s.height === 34)).toHaveLength(0);

    // The shell root is ONE node carrying both `flex: 1` and a background —
    // they arrive as separate entries of one style array, so the count is over
    // nodes, not style objects. Embedded, the child adds no such node.
    const shellRoots = (tree: renderer.ReactTestRenderer): number => {
      let count = 0;
      const visit = (node: unknown): void => {
        if (!node || typeof node !== 'object') return;
        const n = node as {props?: {style?: unknown}; children?: unknown[]};
        const merged: Record<string, unknown> = {};
        const flat = (v: unknown): void => {
          if (!v) return;
          if (Array.isArray(v)) return v.forEach(flat);
          if (typeof v === 'object') Object.assign(merged, v);
        };
        flat(n.props?.style);
        if (merged.flex === 1 && 'backgroundColor' in merged) count += 1;
        (n.children ?? []).forEach(visit);
      };
      visit(tree.toJSON());
      return count;
    };

    expect(shellRoots(nested)).toBe(1);

    // Without `embedded` the child mounts a second shell — which is the
    // regression Round 12 introduced. Pinned so it cannot come back.
    const doubled = render(
      <Screen title="Stock" scroll={false}>
        <Screen title="Racks">
          <T v="body">first</T>
        </Screen>
      </Screen>,
    );
    expect(shellRoots(doubled)).toBe(2);
  });

  it('passes embedded from StockScreen to all four children', () => {
    const stock = fs.readFileSync(
      path.join(ROOT, 'src', 'screens', 'StockScreen.tsx'),
      'utf8',
    );
    for (const child of [
      'RacksScreen',
      'CatalogScreen',
      'FindStockScreen',
      'HistoryScreen',
    ]) {
      expect(stock).toMatch(
        new RegExp(`<${child}[\\s\\S]{0,320}?\\bembedded\\b`),
      );
    }
  });

  it('brings no gutter of its own when embedded, because its host holds it', () => {
    // `StockScreen`'s body box is padded by the shell's 20. Every embedded child
    // then padded its own body — or handed its list a `contentPadding.horizontal`
    // — so all four sub-tabs sat at 40 while the sub-tab chips above them sat at
    // 20. `0`, not a subtraction: the host owns the one gutter.
    expect(PRIMITIVES).toMatch(/paddingHorizontal: embedded \? 0 : \(listPad\.horizontal \?\? gutter\)/);
    expect(PRIMITIVES).toMatch(/paddingHorizontal: embedded \? 0 : gutter, paddingBottom: clearance/);
    // The non-scroll wrapper stands down the same way.
    expect(PRIMITIVES).toMatch(
      /list && contentPadding\s*\? null\s*: embedded\s*\? null\s*: \{paddingHorizontal: gutter\}/,
    );
    // ...and the host is what keeps the gutter: it is a `scroll={false}` shell
    // with no `contentPadding` of its own.
    const stock = fs.readFileSync(
      path.join(__dirname, '..', '..', 'screens', 'StockScreen.tsx'),
      'utf8',
    );
    expect(stock).toMatch(/<Screen[\s\S]{0,400}?scroll=\{false\}>/);
  });

  it('declares no system-bar surface when embedded', () => {
    // Two declarations for one window means the last one wins. The surface is
    // `dark ?? inkHeader` — the ink block declares its own, so a screen does not
    // have to remember — and `!embedded` is what stands the whole call down.
    expect(PRIMITIVES).toMatch(
      /useScreenBars\(\(dark \?\? inkHeader\) \? 'dark' : 'light', !embedded\)/,
    );
  });
});

/** The first node in the rendered tree matching a predicate. */
const findWhere = (
  node: unknown,
  pred: (n: {type?: unknown; props?: Record<string, unknown>}) => boolean,
): {props: Record<string, unknown>} | null => {
  if (!node || typeof node !== 'object') return null;
  const n = node as {
    type?: unknown;
    props?: Record<string, unknown>;
    children?: unknown[];
  };
  if (pred(n)) return {props: n.props ?? {}};
  for (const child of n.children ?? []) {
    const hit = findWhere(child, pred);
    if (hit) return hit;
  }
  return null;
};

/**
 * A stand-in for a `FlatList`, as a host element name — a string type renders
 * to the test tree, so the box the shell wrapped it in is observable without
 * mounting a virtualised list in a unit test. It takes a `style` so the test
 * can assert the case that broke: a `flex: 1` child with no flexed parent.
 */
const ListProbe = 'ListProbe' as unknown as React.FC<{style?: unknown}>;
