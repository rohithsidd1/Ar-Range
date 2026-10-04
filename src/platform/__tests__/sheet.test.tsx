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

import React from 'react';
import {ScrollView, Text} from 'react-native';
import TestRenderer, {act} from 'react-test-renderer';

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
  const {View} = require('react-native');
  class TrueSheetMock extends React2.Component<any> {
    present = (index: number) => mockPresent(index);
    dismiss = () => mockDismiss();
    render() {
      // The native grabber is off; the app draws its own, so the mock draws
      // nothing here and the test finds the app's handle in the children.
      return React2.createElement(
        View,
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

  it('a 5-row chooser fits: opens auto, one scroll root, no forced height', () => {
    // The verification case in the log. `auto` measures the content, so a short
    // chooser must present at index 0 and must carry no height of its own —
    // a fixed height here is what made sheets open at the wrong size.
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
    // One scroll root, and it is the native sheet's.
    expect(tree.root.findAllByType(ScrollView)).toHaveLength(1);
  });

  it('a 12-row chooser uses the same single scroll root, so it can scroll', () => {
    // The long-list case: same structure, more rows. Nothing about a long
    // sheet may add a second scroll view or a max-height clamp — both were the
    // old 'UI on UI' failure.
    const rows = Array.from({length: 12}, (_, i) => <Text key={i}>{`row-${i}`}</Text>);
    let tree!: TestRenderer.ReactTestRenderer;
    act(() => {
      tree = TestRenderer.create(
        <BottomSheet visible onClose={() => {}} title="Pick a rack">
          {rows}
        </BottomSheet>,
      );
    });
    act(() => nativeProps(tree).onMount());
    expect(labels(tree)).toContain('row-11');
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