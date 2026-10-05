/**
 * THE BOTTOM SHEET, MOUNTED — round 4 #2.
 *
 * `platform/sheet.tsx` is normally untestable in jest: the theme pulls
 * AsyncStorage and `ui/Icon` pulls `lucide-react-native`'s untranspiled `.mjs`.
 * This suite mounts it with both stubbed, so the assertions are about what the
 * component hands the NATIVE module — the sizes, the dismiss wiring, the
 * present/dismiss calls — rather than about its source text.
 *
 * The native module is mocked, so nothing here proves the sheet *looks* right
 * on a device; it proves the JS contract the native view is driven with.
 */
import 'react-native-gesture-handler/jestSetup';

import fs from 'fs';
import path from 'path';
import React from 'react';
import {ScrollView, Text, View} from 'react-native';
import TestRenderer, {act} from 'react-test-renderer';
import type {TrueSheetProps} from '@lodev09/react-native-true-sheet';

// `mock`-prefixed so jest's mock factory may close over them.
const mockPresent = jest.fn();
const mockDismiss = jest.fn();

jest.mock('react-native-safe-area-context', () => {
  const inset = {top: 47, left: 0, right: 0, bottom: 34};
  return {
    SafeAreaProvider: ({children}: any) => children,
    SafeAreaConsumer: ({children}: any) => children(inset),
    useSafeAreaInsets: () => inset,
    useSafeAreaFrame: () => ({x: 0, y: 0, width: 390, height: 844}),
    initialWindowMetrics: {
      frame: {x: 0, y: 0, width: 390, height: 844},
      insets: inset,
    },
  };
});

jest.mock('@lodev09/react-native-true-sheet', () => {
  const React2 = require('react');
  // Named to not shadow the outer `View` import the structural tests below
  // compare element types against.
  const {View: MockView} = require('react-native');
  class TrueSheetMock extends React2.Component<any> {
    present = (index: number) => mockPresent(index);
    dismiss = () => mockDismiss();
    render() {
      // The native grabber is off; the app draws its own, so the mock draws
      // nothing here and the test finds the app's handle in the children.
      return React2.createElement(
        MockView,
        {testID: 'true-sheet-host'},
        this.props.children,
      );
    }
  }
  return {TrueSheet: TrueSheetMock};
});

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async () => null),
    setItem: jest.fn(async () => undefined),
    removeItem: jest.fn(async () => undefined),
  },
}));

// `ui/T` and `ui/Icon` are presentational, but each drags a native module into
// jest (`ui/T` → the store → react-native-fs; `ui/Icon` → lucide's
// untranspiled `.mjs`). Both are stubbed with the minimum the sheet draws: a
// Text, and one glyph. Nothing under test here touches either.
jest.mock('../../ui/T', () => {
  const React2 = require('react');
  const {Text} = require('react-native');
  return {
    T: ({children, ...rest}: any) => React2.createElement(Text, rest, children),
  };
});
jest.mock('../../ui/Icon', () => ({Icon: () => null}));

// `useTheme` needs its provider. The sheet reads only `color.paper` and
// `color.divider`, so a two-key palette is the whole theme it needs.
jest.mock('../../theme', () => {
  const actual = jest.requireActual('../../theme/tokens');
  return {
    ...actual,
    useTheme: () => ({color: {paper: '#FFFFFF', divider: '#E6E6E6'}}),
    useThemedStyles: (fn: (c: unknown) => unknown) => fn({paper: '#FFFFFF', divider: '#E6E6E6'}),
    semantic: () => ({}),
    inputTextStyle: () => ({}),
    labelSmStyle: () => ({}),
  };
});

const {BottomSheet} = require('../../platform/sheet');
const {sheetSizeIndex, SHEET_SIZES} = require('../../platform/sheetSizes');

const labels = (tree: TestRenderer.ReactTestRenderer): string[] =>
  tree.root
    .findAllByType(Text)
    .flatMap(t => [t.props.children])
    .filter((c): c is string => typeof c === 'string');

/** The props the component handed the native module on its last render. */
const nativeProps = (tree: TestRenderer.ReactTestRenderer) => {
  const node = tree.root.findAll(
    n => typeof n.type !== 'string' && 'sizes' in (n.props ?? {}),
  )[0];
  return node.props as {
    sizes: string[];
    dismissible: boolean;
    grabber: boolean;
    cornerRadius: number;
    onDismiss: () => void;
    onMount: () => void;
  };
};

beforeEach(() => {
  mockPresent.mockClear();
  mockDismiss.mockClear();
});


describe('THE LAYER COUNT — round 6, the two-overlapping-layers defect', () => {
  /**
   * TrueSheet's content container is NATIVE-MEASURED: it reports a content
   * height and the native view sizes and positions the sheet from that number.
   * Every child handed to TrueSheet is therefore measured on its own, and two
   * independent children are two layers — the head drawing over the body, on
   * both iOS and Android. So the wrapper must hand TrueSheet ONE child.
   */
  const trueSheetChildren = (tree: TestRenderer.ReactTestRenderer) => {
    const host = tree.root.find(
      n => typeof n.type === 'string' && n.props?.testID === 'true-sheet-host',
    );
    return React.Children.toArray(host.props.children);
  };

  it('hands the native sheet exactly ONE child — the column', () => {
    let tree!: TestRenderer.ReactTestRenderer;
    act(() => {
      tree = TestRenderer.create(
        <BottomSheet visible onClose={() => {}} title="Adjust A-01">
          <Text>reason field</Text>
        </BottomSheet>,
      );
    });
    // ONE element. Two is the bug: two independently measured layers, and the
    // head overlaps the body.
    const children = trueSheetChildren(tree);
    expect(children).toHaveLength(1);
    expect(React.isValidElement(children[0])).toBe(true);
  });

  it('renders the head EXACTLY ONCE, sticky inside the one scroll view', () => {
    let tree!: TestRenderer.ReactTestRenderer;
    act(() => {
      tree = TestRenderer.create(
        <BottomSheet visible onClose={() => {}} title="Adjust A-01">
          <Text>reason field</Text>
        </BottomSheet>,
      );
    });
    // The app's own 36x4 handle, drawn once: a second one is the tell that the
    // native grabber and the app handle are both on screen.
    const handles = tree.root.findAll(n => {
      if (typeof n.type !== 'string' || n.props?.style == null) {
        return false;
      }
      const flat = [n.props.style].flat(3);
      return flat.some((s: any) => s?.width === 36 && s?.height === 4);
    });
    expect(handles).toHaveLength(1);

    // The title and the single Close control each appear once. Host nodes
    // only: react-test-renderer reports the composite element and the host
    // node for the same Pressable.
    expect(labels(tree).filter(t => t === 'Adjust A-01')).toHaveLength(1);
    const closes = tree.root.findAll(
      n =>
        typeof n.type === 'string' &&
        n.props?.accessibilityRole === 'button' &&
        n.props?.accessibilityLabel === 'Close',
    );
    expect(closes).toHaveLength(1);

    // Exactly ONE scroll view — TrueSheet's only child — and the head is its
    // first row, pinned sticky.
    const scrolls = tree.root.findAllByType(ScrollView);
    expect(scrolls).toHaveLength(1);
    expect(scrolls[0].props.stickyHeaderIndices).toEqual([0]);
  });

  it('the ScrollView is TrueSheet’s only child; the head is its first row', () => {
    // The structural statement of the round-8 fix. iOS pins the `scrollRef`
    // view to the content box and treats `subviews[0]` as the content, so a
    // head sitting OUTSIDE the scroll view is stretched over by the pin.
    // With the head as the scroll view's first (sticky) row, the native pin
    // and the RN layout agree: one child, one layer.
    const sheet = (title?: string) => (
      <BottomSheet visible onClose={() => {}} title={title}>
        <Text>qty stepper</Text>
      </BottomSheet>
    );
    for (const title of ['Detergent', undefined]) {
      let tree!: TestRenderer.ReactTestRenderer;
      act(() => {
        tree = TestRenderer.create(sheet(title));
      });
      // One child, and it is the ScrollView — for a titled sheet and a
      // title-less one alike.
      const children = trueSheetChildren(tree);
      expect(children).toHaveLength(1);
      const only = children[0] as React.ReactElement<any>;
      expect(only.type).toBe(ScrollView);
      // Its first row is the sticky head carrying the handle.
      const rows = React.Children.toArray(only.props.children);
      expect(rows.length).toBeGreaterThan(1);
      const head = rows[0] as React.ReactElement<any>;
      expect(head.type).toBe(View);
      const headLabels = TestRenderer.create(head)
        .root.findAllByType(Text)
        .map(t => t.props.children);
      if (title !== undefined) {
        expect(headLabels).toContain(title);
      }
      // The scroll view is driven the way v2 coordinates it.
      expect(only.props.nestedScrollEnabled).toBe(true);
      expect(only.props.bounces).toBe(false);
      expect(only.props.keyboardShouldPersistTaps).toBe('handled');
    }
  });

  it('opens, dismisses and RE-OPENS the same mounted native view', () => {
    // TrueSheet is declared once for the wrapper's lifetime and driven
    // imperatively, so `onMount` fires exactly once. Two opens, two presents.
    const onClose = jest.fn();
    const sheet = (v: boolean) => (
      <BottomSheet visible={v} onClose={onClose} title="Close draft?">
        <Text>body</Text>
      </BottomSheet>
    );
    let tree!: TestRenderer.ReactTestRenderer;
    act(() => {
      tree = TestRenderer.create(sheet(true));
    });
    act(() => nativeProps(tree).onMount());
    expect(mockPresent).toHaveBeenCalledTimes(1);

    act(() => tree.update(sheet(false)));
    expect(mockDismiss).toHaveBeenCalledTimes(1);
    // The native echo of our own dismiss must not reach the caller.
    act(() => nativeProps(tree).onDismiss());
    expect(onClose).not.toHaveBeenCalled();

    act(() => tree.update(sheet(true)));
    expect(mockPresent).toHaveBeenCalledTimes(2);
  });

  it('reports a native dismissal as onClose', () => {
    // Scrim tap / drag / Android back all arrive as TrueSheet's onDismiss,
    // which IS the caller's onClose.
    const onClose = jest.fn();
    let tree!: TestRenderer.ReactTestRenderer;
    act(() => {
      tree = TestRenderer.create(
        <BottomSheet visible onClose={onClose} title="Scan with">
          <Text>body</Text>
        </BottomSheet>,
      );
    });
    act(() => nativeProps(tree).onDismiss());
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('draws nothing with position:absolute or a transform', () => {    // There is no scrim, no overlay and no second wrapper of our own here:
    // TrueSheet draws the scrim and moves the sheet. A style that positions
    // or transforms a node inside the column is how a second layer reappears.
    let tree!: TestRenderer.ReactTestRenderer;
    act(() => {
      tree = TestRenderer.create(
        <BottomSheet visible onClose={() => {}} title="Scan with">
          <Text>body</Text>
        </BottomSheet>,
      );
    });
    const offending = tree.root
      .findAll(n => typeof n.type === 'string' && n.props?.style)
      .filter(n => {
        const styles = ([] as any[]).concat(n.props.style).flat(2);
        return styles.some(
          s =>
            s &&
            typeof s === 'object' &&
            (s.position === 'absolute' || s.transform !== undefined),
        );
      });
    expect(offending).toHaveLength(0);
  });
});

describe('THE WRAPPER OWNS SCROLLING — round 8, no second scroll root', () => {
  /**
   * The wrapper's ScrollView is TrueSheet's only child and the thing the
   * native sheet coordinates. A ScrollView, FlatList or SectionList inside
   * a sheet BODY is invisible to the native side: its drag never resolves
   * and the two gesture systems contend — the old "UI on UI" failure round
   * 4 removed from four call sites. Every sheet body must be plain Views;
   * screens that scroll do so OUTSIDE their sheets, never inside.
   *
   * Region-scoped, not file-scoped: screens like `StockBody` or the gallery
   * own a screen-level scroll AND a sheet, which is fine — only scroll tags
   * between `<BottomSheet` and its matching `</BottomSheet>` fail this.
   */
  const ROOT = path.join(__dirname, '..', '..', '..');

  const walk = (dir: string): string[] =>
    fs.readdirSync(dir, {withFileTypes: true}).flatMap(e => {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) {
        if (e.name === '__tests__') {
          return [];
        }
        return walk(p);
      }
      return /\.tsx$/.test(e.name) ? [p] : [];
    });

  const sheetBodies = (src: string): string[] => {
    const bodies: string[] = [];
    let from = 0;
    for (;;) {
      const open = src.indexOf('<BottomSheet', from);
      if (open < 0) {
        return bodies;
      }
      const tag = /<\/?BottomSheet[\s>]/g;
      tag.lastIndex = open;
      let depth = 0;
      let m: RegExpExecArray | null = null;
      let last: RegExpExecArray | null = null;
      while ((m = tag.exec(src)) !== null) {
        last = m;
        depth += m[0][1] === '/' ? -1 : 1;
        if (depth === 0) {
          break;
        }
      }
      const end = last !== null && depth === 0 ? last.index : src.length;
      bodies.push(src.slice(open, end));
      from = end;
      if (last === null) {
        return bodies;
      }
    }
  };

  it('no sheet body renders its own ScrollView, FlatList or SectionList', () => {
    const offenders = [path.join(ROOT, 'src', 'screens'), path.join(ROOT, 'src', 'ui')]
      .flatMap(walk)
      .filter(f => {
        const bodies = sheetBodies(fs.readFileSync(f, 'utf8'));
        return bodies.some(b => /<(ScrollView|FlatList|SectionList)[\s>]/.test(b));
      })
      .map(f => path.relative(ROOT, f))
      .sort();
    expect(offenders).toEqual([]);
  });
});

describe('AGAINST THE v2 API — round 7, read from the installed .d.ts', () => {  /**
   * The package is `@lodev09/react-native-true-sheet@2.0.6`. Its `.d.ts`
   * (`lib/typescript/commonjs/src/`) declares `sizes?: SheetSize[]` with
   * `SheetSize = 'auto' | number | `${number}%` | 'small' | 'medium' |
   * 'large'` — there is NO `detents` prop — plus `dismissible`,
   * `grabber` (iOS-only), `backgroundColor`, `cornerRadius`, `scrollRef`
   * ("the main scrollable ref that Sheet should handle on IOS"),
   * `contentContainerStyle`, `onMount`, `onDismiss`, and
   * `present(index?: number): Promise<void>` / `dismiss(): Promise<void>`.
   * It exports NO scroll component (`index.d.ts` re-exports `TrueSheet`,
   * its types and `TrueSheetGrabber` only).
   */
  it('the size mapping output is a legal v2 `sizes` value', () => {
    // The compiler is the test: if the library renames `sizes`, drops a
    // value, or changes a callback signature, this file stops compiling.
    // `sheet.tsx` goes one further — its `SIZES` constant is typed as
    // `TrueSheetProps['sizes']`.
    const sizes: TrueSheetProps['sizes'] = [...SHEET_SIZES];
    expect(sizes).toEqual(['auto', 'large']);
    expect(sheetSizeIndex(['content', 'half'])).toBe(0);
    expect(sheetSizeIndex(['content', 'full'])).toBe(1);
    const onDismiss: TrueSheetProps['onDismiss'] = () => {};
    const onMount: TrueSheetProps['onMount'] = () => {};
    expect(typeof onDismiss).toBe('function');
    expect(typeof onMount).toBe('function');
  });

  it('passes no prop the .d.ts does not declare, and uses no escape hatches', () => {
    // The v1-era `detents` name must never leak onto the native view: v2
    // calls the prop `sizes`. Our own `detents` prop is mapped through
    // `sheetSizeIndex` and never forwarded. And tsc must be clean WITHOUT
    // `as any`, `as unknown`, `// @ts-ignore` or `// @ts-expect-error` in
    // `sheet.tsx` — if a prop does not type-check, it does not exist.
    const src = fs.readFileSync(
      path.join(__dirname, '..', 'sheet.tsx'),
      'utf8',
    );
    const code = src
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/(^|[^:])\/\/.*$/gm, '$1');
    // `[^>]*` cannot cross the `>` that closes the opening tag, so this
    // scans the `<TrueSheet>` props only — not our own `detents` prop.
    expect(code).not.toMatch(/<TrueSheet[^>]*detents/);
    expect(code).toMatch(/<TrueSheet[^>]*sizes=\{SIZES\}/);
    expect(src).not.toMatch(/as any|as unknown|@ts-ignore|@ts-expect-error/);
  });
});

describe('BottomSheet on TrueSheet — the contract the native view is driven with', () => {
  it('renders a TrueSheet with the auto + large sizes', () => {
    let tree!: TestRenderer.ReactTestRenderer;
    act(() => {
      tree = TestRenderer.create(
        <BottomSheet visible onClose={() => {}} title="Adjust A-01">
          <Text>body</Text>
        </BottomSheet>,
      );
    });
    // One native sheet view. Host instances only: react-test-renderer reports
    // both the composite element and the host node for the same view.
    const hostViews = tree.root.findAll(
      n => typeof n.type === 'string' && n.props?.testID === 'true-sheet-host',
    );
    expect(hostViews).toHaveLength(1);
    expect(nativeProps(tree).sizes).toEqual([...SHEET_SIZES]);
    expect([...SHEET_SIZES]).toEqual(['auto', 'large']);
    // The app draws its own 36x4 handle, so the native grabber is off.
    expect(nativeProps(tree).grabber).toBe(false);
    expect(nativeProps(tree).cornerRadius).toBeGreaterThan(0);
  });

  it('presents at the auto index when visible, and dismisses when not', () => {
    // onMount gates the first present: TrueSheet drops a present() that lands
    // before the native view exists.
    let tree!: TestRenderer.ReactTestRenderer;
    act(() => {
      tree = TestRenderer.create(
        <BottomSheet visible onClose={() => {}}>
          <Text>body</Text>
        </BottomSheet>,
      );
    });
    expect(mockPresent).not.toHaveBeenCalled();

    act(() => nativeProps(tree).onMount());
    expect(mockPresent).toHaveBeenCalledWith(0);

    act(() => {
      tree.update(
        <BottomSheet visible={false} onClose={() => {}}>
          <Text>body</Text>
        </BottomSheet>,
      );
    });
    expect(mockDismiss).toHaveBeenCalled();
  });

  it('opens a form sheet (detents ending at full) at the large index', () => {
    let tree!: TestRenderer.ReactTestRenderer;
    act(() => {
      tree = TestRenderer.create(
        <BottomSheet visible onClose={() => {}} detents={['content', 'half', 'full']}>
          <Text>reason field</Text>
        </BottomSheet>,
      );
    });
    act(() => nativeProps(tree).onMount());
    expect(mockPresent).toHaveBeenCalledWith(1);
    // And the pure mapping is the same answer, without a render.
    expect(sheetSizeIndex(['content', 'half', 'full'])).toBe(1);
    expect(sheetSizeIndex(['content'])).toBe(0);
  });

  it('reports a native dismiss as onClose, and only once per dismissal', () => {
    const onClose = jest.fn();
    let tree!: TestRenderer.ReactTestRenderer;
    act(() => {
      tree = TestRenderer.create(
        <BottomSheet visible onClose={onClose} title="Close draft?">
          <Text>body</Text>
        </BottomSheet>,
      );
    });
    // scrim tap / drag / Android back all arrive as onDismiss.
    act(() => nativeProps(tree).onDismiss());
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('a 5-row chooser fits: opens auto, measured from the scroll content', () => {
    // The verification case in the log. `auto` measures the content, so a short
    // chooser must present at index 0 and must carry no height of its own —
    // a fixed height here is what made sheets open at the wrong size.
    // Round 8: the SAME scroll view serves both sizes — TrueSheet measures
    // the ScrollView's content for `auto` (`min(contentHeight, maxDetent)`
    // per its Swift), so short content stays content-fitted.
    const rows = (n: number) => (
      <>
        {Array.from({length: n}, (_, i) => (
          <Text key={i}>{`row-${i}`}</Text>
        ))}
      </>
    );
    let tree!: TestRenderer.ReactTestRenderer;
    act(() => {
      tree = TestRenderer.create(
        <BottomSheet visible onClose={() => {}} title="Scan with">
          {rows(5)}
        </BottomSheet>,
      );
    });
    act(() => nativeProps(tree).onMount());
    expect(mockPresent).toHaveBeenCalledWith(0);
    expect(labels(tree)).toContain('row-4');
    // One scroll root for `auto` too — the sheet's only child.
    expect(tree.root.findAllByType(ScrollView)).toHaveLength(1);
  });

  it('a 14-row chooser opens large with the ONE scroll root, so it can scroll', () => {
    // The Gallery case. A long chooser is opened at `large` (detents ending
    // at `full`), where the sheet has a bounded size: the single scroll
    // root fills it and the rows scroll inside the sheet instead of
    // overflowing a content-fitted one.
    const rows = Array.from({length: 14}, (_, i) => <Text key={i}>{`row-${i}`}</Text>);
    let tree!: TestRenderer.ReactTestRenderer;
    act(() => {
      tree = TestRenderer.create(
        <BottomSheet
          visible
          onClose={() => {}}
          title="Pick a rack"
          detents={['content', 'full']}>
          {rows}
        </BottomSheet>,
      );
    });
    act(() => nativeProps(tree).onMount());
    expect(mockPresent).toHaveBeenCalledWith(1);
    expect(labels(tree)).toContain('row-13');
    // Counted by TYPE: the same prop is forwarded down to the native view, so
    // a prop search matches several nodes for one scroll view.
    const scrolls = tree.root.findAllByType(ScrollView);
    expect(scrolls).toHaveLength(1);
    expect(scrolls[0].props.nestedScrollEnabled).toBe(true);
  });

  it('the line editor opens large and is keyboard aware', () => {
    // The log's third verification case.
    let tree!: TestRenderer.ReactTestRenderer;
    act(() => {
      tree = TestRenderer.create(
        <BottomSheet
          visible
          onClose={() => {}}
          title="Detergent"
          detents={['content', 'full']}>
          <Text>qty stepper</Text>
        </BottomSheet>,
      );
    });
    act(() => nativeProps(tree).onMount());
    expect(mockPresent).toHaveBeenCalledWith(1);
    // Max height available by dragging up to the second size.
    expect(nativeProps(tree).sizes).toEqual(['auto', 'large']);
    const scroll = tree.root.findAll(n => n.props?.nestedScrollEnabled === true)[0];
    expect(scroll.props.keyboardShouldPersistTaps).toBe('handled');
    expect(scroll.props.keyboardDismissMode).toBe('interactive');
  });

  it('draws the title and children the app asked for', () => {
    let tree!: TestRenderer.ReactTestRenderer;
    act(() => {
      tree = TestRenderer.create(
        <BottomSheet visible onClose={() => {}} title="Adjust A-01">
          <Text>reason field</Text>
        </BottomSheet>,
      );
    });
    expect(labels(tree)).toEqual(
      expect.arrayContaining(['Adjust A-01', 'reason field']),
    );
  });

  it('is NOT presented on mount when visible is false', () => {
    // The native view is declared (TrueSheet's imperative usage) but never
    // presented: no `present()` call, so nothing is on screen. Screens that
    // hold a permanently-mounted sheet therefore cost no visible sheet.
    let tree!: TestRenderer.ReactTestRenderer;
    act(() => {
      tree = TestRenderer.create(
        <BottomSheet visible={false} onClose={() => {}}>
          <Text>body</Text>
        </BottomSheet>,
      );
    });
    act(() => nativeProps(tree).onMount());
    expect(mockPresent).not.toHaveBeenCalled();
  });

  it('fires onClose ONCE when the caller closes it declaratively', () => {
    // The bug this mounted suite caught: `visible` going false calls the
    // native `dismiss()`, which fires `onDismiss` on the way out — and that
    // echo must NOT reach the caller a second time, or a toast or a navigate
    // in `onClose` fires twice for one tap.
    const onClose = jest.fn();
    let tree!: TestRenderer.ReactTestRenderer;
    const sheet = (visible: boolean) => (
      <BottomSheet visible={visible} onClose={onClose} title="Close draft?">
        <Text>body</Text>
      </BottomSheet>
    );
    act(() => {
      tree = TestRenderer.create(sheet(true));
    });
    act(() => nativeProps(tree).onMount());
    expect(mockPresent).toHaveBeenCalledWith(0);

    // The caller closes itself: one dismiss, then the native echo.
    act(() => {
      tree.update(sheet(false));
    });
    expect(mockDismiss).toHaveBeenCalledTimes(1);
    act(() => nativeProps(tree).onDismiss());
    expect(onClose).not.toHaveBeenCalled();
  });

  it('re-opens after a gesture dismissal — present() is called AGAIN', () => {
    // THE DEFECT: TrueSheet is declared once and never unmounted, so `onMount`
    // fires exactly once for the component's lifetime. If the ready flag is
    // cleared on dismiss, the second open queues a `present` that never
    // flushes and the sheet simply does not come back.
    const onClose = jest.fn();
    let visible = true;
    let tree!: TestRenderer.ReactTestRenderer;
    const sheet = (v: boolean) => (
      <BottomSheet visible={v} onClose={onClose} title="Close draft?">
        <Text>body</Text>
      </BottomSheet>
    );
    act(() => {
      tree = TestRenderer.create(sheet(visible));
    });

    // First open.
    act(() => nativeProps(tree).onMount());
    expect(mockPresent).toHaveBeenCalledTimes(1);
    expect(mockPresent).toHaveBeenLastCalledWith(0);

    // The user drags it away: native dismiss -> onClose -> parent sets false.
    act(() => nativeProps(tree).onDismiss());
    expect(onClose).toHaveBeenCalledTimes(1);
    visible = false;
    act(() => {
      tree.update(sheet(visible));
    });
    act(() => nativeProps(tree).onDismiss());

    // Second open, on the SAME mounted native view.
    visible = true;
    act(() => {
      tree.update(sheet(visible));
    });

    expect(mockPresent).toHaveBeenCalledTimes(2);
    expect(mockPresent).toHaveBeenLastCalledWith(0);
  });

  it('re-opens after the X button closed it declaratively', () => {
    // Same second-open path, reached the other way: X -> onClose -> false.
    const onClose = jest.fn();
    let tree!: TestRenderer.ReactTestRenderer;
    const sheet = (v: boolean) => (
      <BottomSheet visible={v} onClose={onClose} title="Close draft?">
        <Text>body</Text>
      </BottomSheet>
    );
    act(() => {
      tree = TestRenderer.create(sheet(true));
    });
    act(() => nativeProps(tree).onMount());
    act(() => {
      tree.update(sheet(false));
    });
    act(() => nativeProps(tree).onDismiss());
    act(() => {
      tree.update(sheet(true));
    });
    expect(mockPresent).toHaveBeenCalledTimes(2);
    // The X press must close it exactly once, too.
    expect(onClose).not.toHaveBeenCalled();
  });

  it('still reports a native dismissal, so scrim and drag reach the caller', () => {
    // The mirror of the case above: nothing closed it declaratively, so the
    // dismissal IS the user's action and must fire onClose.
    const onClose = jest.fn();
    let tree!: TestRenderer.ReactTestRenderer;
    act(() => {
      tree = TestRenderer.create(
        <BottomSheet visible onClose={onClose} title="Close draft?">
          <Text>body</Text>
        </BottomSheet>,
      );
    });
    act(() => nativeProps(tree).onMount());
    act(() => nativeProps(tree).onDismiss());
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
