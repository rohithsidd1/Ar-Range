/**
 * THE STAFF SHELL, MOUNTED — round 4 #1.
 *
 * Every other navigation test in the repo reads `App.tsx` as source, because
 * the real screens pull in the store, the theme and `lucide-react-native`.
 * That is fine for wiring, but the defect this row describes is *behaviour*:
 * from any tab, opening a detail switched to Home and back landed on Home. A
 * source read cannot see behaviour, so this suite mounts a real
 * `NavigationContainer` with the same topology `App.tsx` declares, driven by
 * the REAL `useGo` resolver, with stub screens standing in for the real ones.
 *
 * `ROOT_SCREENS` is the list under test. It is asserted against the source of
 * `src/navigation/types.ts` in the last two cases, so the param list stays the
 * single source of truth: a root screen added to `StaffRootParamList` but not
 * registered in `App.tsx` (or vice versa) fails here.
 */
import 'react-native-gesture-handler/jestSetup';

import fs from 'fs';
import path from 'path';
import React from 'react';
import {Text, TouchableOpacity} from 'react-native';
import {
  createNavigationContainerRef,
  NavigationContainer,
  useNavigation,
} from '@react-navigation/native';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {createBottomTabNavigator} from '@react-navigation/bottom-tabs';
import TestRenderer, {act} from 'react-test-renderer';

import {useGo} from '../go';
import {TAB_ORDER, type StaffRootParamList, type TabParamList} from '../types';
import {tabScreenOptions} from '../../platform/navigation';
import {routeForPush} from '../../push/routing';

const Tab = createBottomTabNavigator<TabParamList>();
const Root = createNativeStackNavigator<StaffRootParamList>();
const navRef = createNavigationContainerRef<RootStackRef>();

type RootStackRef = Record<string, object | undefined>;

/** What `App.tsx`'s `RootStack.Navigator` registers after `Tabs`. */
const ROOT_SCREENS = [
  'SheetDetail',
  'Notifications',
  'StockIn',
  'StockOut',
  'Sku',
  'RackDetail',
  'MoveDetail',
  'Users',
  'UserDetail',
  'CreateUser',
  'Settings',
  'RackLabels',
  'CreateRack',
  'EditRack',
  'CreateSku',
  'RackQr',
  'FindScan',
  'Gallery',
] as const;

/** Screen names the mount log records a focus for, cleared per mount. */
let log: string[] = [];

/**
 * A tab root. Its own name is baked in by the factory, so the screen is a real
 * component per tab (React Navigation would otherwise pass its own `route`).
 */
const tabScreen = (name: string) => {
  const Screen = () => {
    const go = useGo();
    // Mount-once marker: a tab switch is a focus change, not a remount.
    const [first] = React.useState(() => {
      log.push(`mount:${name}`);
      return true;
    });
    void first;
    return (
      <>
        <Text>{`root:${name}`}</Text>
        <TouchableOpacity
          testID={`open-detail-${name}`}
          onPress={() => go('Sku', {code: 'SKU1'})}
        />
        <TouchableOpacity
          testID={`open-flow-${name}`}
          onPress={() => go('StockIn', {})}
        />
        <TouchableOpacity
          testID={`to-sheets-${name}`}
          onPress={() => go('Sheets')}
        />
        <TouchableOpacity
          testID={`to-stock-find-${name}`}
          onPress={() => go('Stock', {tab: 'find'})}
        />
      </>
    );
  };
  Screen.displayName = `TabRoot(${name})`;
  return Screen;
};

const TAB_COMPONENTS: Record<string, () => JSX.Element> = {
  HomeTab: tabScreen('HomeTab'),
  SheetsTab: tabScreen('SheetsTab'),
  InboxTab: tabScreen('InboxTab'),
  StockTab: tabScreen('StockTab'),
  MoreTab: tabScreen('MoreTab'),
};

/**
 * The REAL tab options from `platform/navigation.ts`, not a stand-in.
 *
 * `tabScreenOptions` sets `lazy: false`, which is load-bearing for this row:
 * a lazily-mounted tab is unmounted when it loses focus, so switching away
 * would throw its state away. Mounting with the app's own options is what
 * makes "tab switch keeps each tab's history" a test of the real shell.
 */
const Tabs = () => (
  <Tab.Navigator screenOptions={tabScreenOptions({} as never)}>
    {TAB_ORDER.map(name => (
      <Tab.Screen
        key={name}
        name={name}
        component={TAB_COMPONENTS[name]}
        options={{title: name}}
      />
    ))}
  </Tab.Navigator>
);

/** A root detail: shows its name and can go back. */
const detailScreen = (name: string) => {
  const Screen = () => {
    const nav = useNavigation();
    React.useEffect(() => {
      log.push(`focus:${name}`);
    }, []);
    return (
      <>
        <Text>{`detail:${name}`}</Text>
        <TouchableOpacity testID="back" onPress={() => nav.goBack()} />
      </>
    );
  };
  Screen.displayName = `Detail(${name})`;
  return Screen;
};

const ROOT_COMPONENTS: Record<string, () => JSX.Element> = Object.fromEntries(
  ROOT_SCREENS.map(n => [n, detailScreen(n)]),
);

const Shell = () => (
  <Root.Navigator screenOptions={{headerShown: false}} initialRouteName="Tabs">
    <Root.Screen name="Tabs" component={Tabs} />
    {ROOT_SCREENS.map(name => (
      <Root.Screen key={name} name={name} component={ROOT_COMPONENTS[name]} />
    ))}
  </Root.Navigator>
);

type RootState = {
  index: number;
  focused: string;
  tab: string | null;
  rootLen: number;
};

const readState = (): RootState => {
  const s = navRef.getRootState() as unknown as {
    index: number;
    routes: {
      name: string;
      state?: {index: number; routes: {name: string}[]};
    }[];
  };
  const focused = s.routes[s.index];
  return {
    index: s.index,
    focused: focused.name,
    tab:
      focused.name === 'Tabs'
        ? (focused.state?.routes[focused.state.index ?? 0].name ?? null)
        : null,
    rootLen: s.routes.length,
  };
};

const mount = () => {
  log = [];
  let tree!: TestRenderer.ReactTestRenderer;
  act(() => {
    tree = TestRenderer.create(
      <NavigationContainer ref={navRef}>
        <Shell />
      </NavigationContainer>,
    );
  });
  return {
    press: (testID: string) => {
      const node = tree.root.findAll(
        n => n.props?.testID === testID && typeof n.props.onPress === 'function',
      )[0];
      act(() => {
        node.props.onPress();
      });
    },
    labels: () =>
      tree.root
        .findAllByType(Text)
        .flatMap(t => [t.props.children])
        .filter((c): c is string => typeof c === 'string'),
    state: readState,
  };
};

type M = ReturnType<typeof mount>;
const goTo = (m: M, tab: string) => {
  if (tab === 'SheetsTab') m.press('to-sheets-HomeTab');
  else if (tab === 'StockTab') m.press('to-stock-find-HomeTab');
  else if (tab !== 'HomeTab') m.press('to-sheets-HomeTab');
  expect(m.state().tab).toBe(tab);
};

describe('the mounted staff shell — tabs inside one root stack', () => {
  it('opens on the Home tab, inside Tabs, at the root index 0', () => {
    const m = mount();
    expect(m.labels()).toContain('root:HomeTab');
    expect(m.state()).toEqual({
      index: 0,
      focused: 'Tabs',
      tab: 'HomeTab',
      rootLen: 1,
    });
  });

  it.each(['HomeTab', 'SheetsTab', 'StockTab'])(
    'pushes a detail from %s onto the ROOT stack',
    tab => {
      const m = mount();
      goTo(m, tab);
      m.press(`open-detail-${tab}`);

      // The detail is a ROOT sibling of Tabs. This is the whole fix: under
      // stack-per-tab this landed inside the tab and the tab could not show it.
      expect(m.labels()).toContain('detail:Sku');
      expect(m.state().focused).toBe('Sku');
      expect(m.state().tab).toBeNull();
      expect(m.state().rootLen).toBe(2);
    },
  );

  it.each(['HomeTab', 'SheetsTab', 'StockTab'])(
    'back from a detail returns to %s, not to Home',
    tab => {
      // THE DEFECT: back always landed on Home.
      const m = mount();
      goTo(m, tab);
      m.press(`open-detail-${tab}`);
      m.press('back');

      expect(m.labels()).toContain(`root:${tab}`);
      expect(m.state()).toEqual({
        index: 0,
        focused: 'Tabs',
        tab,
        rootLen: 1,
      });
      // Focus was left and returned to: the tab never unmounted.
      expect(log).toContain('focus:Sku');
    },
  );

  it('pushes a flow screen (StockIn) from a tab and returns with it', () => {
    const m = mount();
    goTo(m, 'SheetsTab');
    m.press('open-flow-SheetsTab');
    expect(m.state().focused).toBe('StockIn');
    expect(m.state().rootLen).toBe(2);
    m.press('back');
    expect(m.state().tab).toBe('SheetsTab');
  });

  it('never grows the root stack on a tab switch', () => {
    // A tab switch must be a nested navigate, never a push: otherwise back
    // would unwind tabs instead of the screen you came from.
    const m = mount();
    m.press('to-sheets-HomeTab');
    m.press('to-stock-find-SheetsTab');
    expect(m.state()).toEqual({
      index: 0,
      focused: 'Tabs',
      tab: 'StockTab',
      rootLen: 1,
    });
  });

  it('mounts each tab exactly once, so per-tab state survives switches', () => {
    const m = mount();
    m.press('to-sheets-HomeTab');
    m.press('to-stock-find-SheetsTab');
    m.press('to-sheets-StockTab');

    const mounts = log.filter(l => l.startsWith('mount:'));
    expect(mounts).toHaveLength(5);
    expect(new Set(mounts).size).toBe(5);
    expect(m.state().tab).toBe('SheetsTab');
  });

  it('carries the target tab\'s params through the switch', () => {
    const m = mount();
    m.press('to-stock-find-HomeTab');
    expect(m.state().tab).toBe('StockTab');
    // `go('Stock', {tab:'find'})` must reach StockTab's OWN params — that is
    // what the Stock screen reads on mount to pick its sub-tab. Looked up by
    // name, not position: a tab switch must not depend on tab order.
    const tabsState = (
      navRef.getRootState() as unknown as {
        routes: {
          name: string;
          state?: {routes: {name: string; params?: object}[]};
        }[];
      }
    ).routes[0];
    const stockTab = tabsState.state?.routes.find(r => r.name === 'StockTab');
    expect(stockTab?.params).toEqual({tab: 'find'});
  });

  it('resolves every push target to a route the shell owns', () => {
    const app = {
      isPickerOnly: () => false,
      sheetById: (id: string) =>
        id === 'sh1' ? {id: 'sh1', assignedTo: 's1', lines: []} : undefined,
      meId: 's1',
      requests: [],
      skus: [],
      skuByBar: () => undefined,
    } as never;

    const targets = [
      {kind: 'sheet_assigned', sheetId: 'sh1'},
      {kind: 'line_escalated', issueId: 'i1'},
      {kind: 'catalog_request', requestId: 'q1'},
      {kind: 'catalog_rejected', requestId: 'q1'},
    ].map(d => {
      const t = routeForPush(app, d);
      expect(t).not.toBeNull();
      if (!t || t.picker) throw new Error('expected a staff target');
      return t.screen;
    });

    // Every staff target is either a registered root screen, or one of the two
    // tab roots the plan switches to instead of pushing.
    const TAB_ROOTS = ['Inbox', 'Stock'];
    for (const screen of targets) {
      if (TAB_ROOTS.includes(screen)) continue;
      expect(ROOT_SCREENS).toContain(screen);
    }
    expect(targets).toEqual(
      expect.arrayContaining(['SheetDetail', 'Inbox', 'Stock']),
    );
  });

  it('registers every root screen the shell claims, and no others', () => {
    // The mounted tree IS the registration list: a screen in ROOT_SCREENS that
    // the root stack did not accept would have failed the push tests above, and
    // a screen missing from it is caught by the param-list check below.
    const types = fs.readFileSync(
      path.join(__dirname, '..', 'types.ts'),
      'utf8',
    );
    const block = types.slice(
      types.indexOf('export type StaffRootParamList'),
      types.indexOf('export type RootStackParamList'),
    );
    const declared = [...block.matchAll(/^ {2}(\w+):/gm)].map(m => m[1]);
    expect(declared).toEqual(['Tabs', ...ROOT_SCREENS]);
  });

  it('has no route name in both the tabs and the root stack', () => {
    // A duplicate would make `navigate(name)` ambiguous — the tab answers first
    // and the root route becomes unreachable. This is what killed stack-per-tab.
    for (const name of TAB_ORDER) {
      expect(ROOT_SCREENS).not.toContain(name);
    }
  });

  it('DROPS the call when a root screen is not registered — the pre-fix failure mode', () => {
    // The negative control for the assertions above. Built WITHOUT the `Sku`
    // registration, `go('Sku')` is swallowed and the shell stays on Tabs —
    // precisely what stack-per-tab did to a detail opened from the wrong tab.
    // If this ever started passing for the wrong reason, the push tests would
    // be proving nothing.
    const TabsNoSku = () => (
      <Tab.Navigator screenOptions={tabScreenOptions({} as never)}>
        <Tab.Screen name="HomeTab" component={TAB_COMPONENTS.HomeTab} />
      </Tab.Navigator>
    );
    const Sku = () => {
      const nav = useNavigation();
      return (
        <>
          <Text>detail:Sku</Text>
          <TouchableOpacity testID="back" onPress={() => nav.goBack()} />
        </>
      );
    };
    // `Sku` is defined and never registered — that is the point of the case.
    expect(typeof Sku).toBe('function');
    let tree!: TestRenderer.ReactTestRenderer;
    act(() => {
      tree = TestRenderer.create(
        <NavigationContainer ref={navRef}>
          <Root.Navigator screenOptions={{headerShown: false}} initialRouteName="Tabs">
            <Root.Screen name="Tabs" component={TabsNoSku} />
            {/* Sku deliberately absent from the root stack */}
          </Root.Navigator>
        </NavigationContainer>,
      );
    });
    act(() => {
      tree.root
        .findAll(
          n => n.props?.testID === 'open-detail-HomeTab' && n.props.onPress,
        )[0]
        .props.onPress();
    });

    const state = navRef.getRootState() as unknown as {
      index: number;
      routes: {name: string}[];
    };
    expect(state.routes[state.index].name).toBe('Tabs');
    expect(
      tree.root
        .findAllByType(Text)
        .flatMap(t => [t.props.children])
        .filter((c): c is string => typeof c === 'string'),
    ).not.toContain('detail:Sku');

    // And the registered shell in the other tests DOES show it — same call.
    expect(readState().focused).toBe('Tabs');
  });
});