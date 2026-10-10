/**
 * The store, the navigator and the icon set are all reachable from
 * `primitives` and none of them is what is under test here — the same mocks
 * `safeAreaOwner.test.tsx` mounts, for the same reason.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
}));

/**
 * The platform barrel is mocked rather than required for real: it reaches
 * `ui/T` and with it `theme/index`, which pulls AsyncStorage's native module —
 * unavailable under jest and irrelevant to the values under test. Everything
 * the primitives call from it is pure geometry (styles, insets) or is never
 * rendered (the sheet).
 */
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

/**
 * `theme/index` reads AsyncStorage to persist the language, so the theme is
 * mocked at its own boundary with the real palette behind it — the styles under
 * test are the layout ones, and they must resolve against the real colours.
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

import fs from 'fs';
import path from 'path';

import React from 'react';
import {Dimensions} from 'react-native';
import renderer from 'react-test-renderer';

import {space} from '../../theme/tokens';
import {AppHeader, Card, Row, Screen} from '../primitives';
import {T} from '../T';

/**
 * ROUND 11 — three spacing fixes in the primitives, so each one holds on every
 * screen and on both OSes at once:
 *
 *  1. `AppHeader` — 4 px between the title and the caption/sync line.
 *  2. `Screen`   — 16 px between the header's bottom edge and the first
 *                  scrolling element, in both list and scroll mode.
 *  3. `Card`/`Row` — 8 px of card padding plus the Row's own 8, so row content
 *                  sits 16 from the card edge instead of a doubled 32–40.
 *
 * The behavioural assertions render the primitives, because these values are
 * only observable in a resolved style. The ownership assertions read the
 * source, because "no screen may set this itself" is a property of the tree.
 */

const PRIMITIVES = fs.readFileSync(
  path.join(__dirname, '..', 'primitives.tsx'),
  'utf8',
);

const WINDOW = {width: 412, height: 915, scale: 3, fontScale: 1};

/**
 * Every style object the rendered tree actually resolved to.
 *
 * Walked from `toJSON()` rather than `findAll`, because `findAll` reports a
 * host element once per owning fiber — the same style comes back twice, which
 * would let "applied once" pass for "applied twice".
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
    const n = node as {props?: {style?: unknown}; children?: unknown[]};
    flat(n.props?.style);
    (n.children ?? []).forEach(visit);
  };
  visit(tree.toJSON());
  return out;
};

const render = (node: React.ReactElement) => renderer.create(node);

/** Every screen source file, minus the Gallery's own board. */
const screenFiles = (): string[] => {
  const root = path.join(__dirname, '..', '..', 'screens');
  const out: string[] = [];
  const walk = (dir: string): void => {
    for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === '__tests__' || entry.name === 'dev') continue;
        walk(full);
      } else if (entry.name.endsWith('.tsx')) {
        out.push(full);
      }
    }
  };
  walk(root);
  return out;
};

beforeEach(() => {
  jest
    .spyOn(Dimensions, 'get')
    .mockImplementation(() => WINDOW as ReturnType<typeof Dimensions.get>);
  jest
    .spyOn(require('react-native'), 'useWindowDimensions')
    .mockReturnValue(WINDOW);
});

afterEach(() => jest.restoreAllMocks());

describe('round 11 #1 — the header title-to-caption gap is 4', () => {
  it('is the 4 px token, not a literal', () => {
    expect(space.x1).toBe(4);
    expect(PRIMITIVES).toMatch(/gap: space\.x1/);
  });

  it('renders the root header with a 4 px column gap', () => {
    const tree = render(<AppHeader title="Sheets" sub="Priya, Admin" />);
    const gaps = styleObjects(tree)
      .map(s => s.gap)
      .filter((g): g is number => typeof g === 'number');
    expect(gaps).toContain(space.x1);
  });

  it('leaves no vertical margin or padding on the caption', () => {
    // Round 13: the caption lives in `headerCaption`, a child of the header's
    // title column. Neither it nor the column may carry a vertical margin or
    // padding, or the 4 px column gap stops being the whole distance.
    const caption = PRIMITIVES.match(/headerCaption: \{[^}]*\}/)![0];
    expect(caption).not.toMatch(/marginTop|paddingTop|marginBottom|paddingBottom/);
    const column = PRIMITIVES.match(/headerColumn: \{[^}]*\}/)![0];
    expect(column).toMatch(/gap: space\.x1/);
    expect(column).not.toMatch(/paddingTop|marginTop|paddingBottom|marginBottom/);
  });

  it('puts the 12 px bottom padding on the header, not between its rows', () => {
    // `slots.headerPadB` is 12 and the header is `paddingBottom: space.x3`.
    const header = PRIMITIVES.match(/^ {4}header: \{[^}]*\}/m)![0];
    expect(header).toMatch(/paddingBottom: space\.x3/);
    const headerRow = PRIMITIVES.match(/headerRow: \{[^}]*\}/)![0];
    expect(headerRow).not.toMatch(/paddingBottom/);
  });

  it('closes the child caption column at 4 with no padding between', () => {
    const wrap = PRIMITIVES.match(/childHeaderWrap: \{[^}]*\}/)![0];
    expect(wrap).toMatch(/gap: space\.x1/);
    // The child header drops its own bottom pad so the 12 belongs under the
    // caption row, not between the title and it.
    expect(PRIMITIVES).toMatch(/childHeaderFlush: \{paddingBottom: 0\}/);
  });
});

describe('round 11 #2 — the body sits 16 below the header', () => {
  /**
   * The top padding of the scrolling element's **content container**, which is
   * what actually separates the header from the first row. In scroll mode that
   * is a `contentContainerStyle` prop (not `style`), so both are read.
   */
  const contentTops = (tree: renderer.ReactTestRenderer): unknown[] => {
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

  it('puts the first content element 16 down, in both modes', () => {
    for (const props of [{}, {list: true}]) {
      const tree = render(
        <Screen title="Sheets" {...props}>
          <T v="body">first</T>
        </Screen>,
      );
      // Round 13: the padding is on the wrapper around the first child, so it
      // holds whichever branch the screen takes.
      expect(contentTops(tree)).toContain(space.x4);
    }
  });

  it('is one wrapper, not a per-branch padding', () => {
    // Round 13: the 16 is `BodyTop`, a wrapper around whatever the shell renders
    // first. It is not a padding on either branch — that is why the child-header
    // screens, which take other branches, were still losing it.
    expect(space.x4).toBe(16);
    expect(PRIMITIVES).toMatch(/bodyTop: \{paddingTop: space\.x4\}/);
    // One wrapper per body branch, both naming `flush` — the two modes the
    // shell can render its body through.
    expect(PRIMITIVES.match(/<BodyTop flush=\{hasToolbar \|\| embedded\}/g)).toHaveLength(2);
    // No branch carries its own top padding any more.
    expect(PRIMITIVES).not.toMatch(/paddingTop: bodyTop/);
  });

  it('gives the toolbar the same 16 above and 12 below', () => {
    const toolbar = PRIMITIVES.match(/toolbar: \{[^}]*\}/)![0];
    expect(toolbar).toMatch(/paddingTop: space\.x4/);
    expect(toolbar).toMatch(/paddingBottom: space\.x3/);
  });

  it('leaves no screen to set a body top with a literal', () => {
    // Screens that hand-roll their own shell instead of using `Screen` may
    // still declare a top padding, but it has to be the token — a bare `0` is
    // how content ended up touching the header hairline in the first place.
    const offenders = screenFiles().filter(f =>
      /paddingTop:\s*\d/.test(fs.readFileSync(f, 'utf8')),
    );
    expect(offenders).toEqual([]);
  });
});

describe('round 11 #3 — a row sits 16 from the card edge', () => {
  it('sums the card 8 and the row 8 to 16', () => {
    expect(space.x2).toBe(8);
    const tree = render(
      <Card gapless>
        <Row title="Users" />
      </Card>,
    );
    const sides = styleObjects(tree)
      .map(s => s.paddingHorizontal)
      .filter((s): s is number => typeof s === 'number');
    // Nothing on the row path may pad it wider than its own 8.
    expect(sides).toContain(space.x2);
    expect(Math.max(...sides)).toBe(space.x2);
    expect(space.x2 + space.x2).toBe(16);
  });

  it('gives a Row-hosting card no vertical padding', () => {
    const tree = render(
      <Card gapless>
        <Row title="Users" />
      </Card>,
    );
    const vertical = styleObjects(tree)
      .map(s => s.paddingVertical)
      .filter((s): s is number => typeof s === 'number');
    expect(vertical).toContain(0);
  });

  it('keeps a hand-built row card on the full 16 pad', () => {
    // `gapless` alone must not drop the padding — only a card that actually
    // hosts `Row`s does, which is what `childHasRow` decides.
    const tree = render(
      <Card gapless>
        <></>
      </Card>,
    );
    const pads = styleObjects(tree)
      .map(s => s.padding)
      .filter((s): s is number => typeof s === 'number');
    expect(pads).toContain(16);
    expect(PRIMITIVES).toMatch(
      /const isRows = hostsRows \?\? childHasRow\(children\)/,
    );
    expect(PRIMITIVES).toMatch(
      /cardBodyRows: \{paddingHorizontal: space\.x2, paddingVertical: 0\}/,
    );
  });

  it('keeps a standalone row 8 sides and 60 tall', () => {
    expect(PRIMITIVES).toMatch(
      /row: \{[\s\S]*?paddingHorizontal: space\.x2,/,
    );
    expect(PRIMITIVES).toMatch(/minHeight: slots\.rowMin/);
  });

  it('insets the hairlines to the row content start', () => {
    // 8 (card) + 8 (row) = 16 from the card edge, so a hairline inside the
    // card carries its own 8 on top of the card's.
    for (const f of ['MoreScreen.tsx', 'SettingsScreen.tsx']) {
      const src = fs.readFileSync(
        path.join(__dirname, '..', '..', 'screens', f),
        'utf8',
      );
      expect(src.match(/hairline: \{[^}]*\}/)![0]).toMatch(
        /marginHorizontal: space\.x2/,
      );
    }
  });

  it('passes no padding style to Card anywhere in the screens', () => {
    const offenders = screenFiles().filter(f =>
      /<Card[^>]*\sstyle=/.test(fs.readFileSync(f, 'utf8')),
    );
    expect(offenders).toEqual([]);
  });
});