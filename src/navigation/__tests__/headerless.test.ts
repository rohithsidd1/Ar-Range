import fs from 'fs';
import path from 'path';

/**
 * THE NAVIGATOR DRAWS NO HEADER OF ITS OWN.
 *
 * The design draws its own headers (`AppHeader`), so every navigator in the
 * app must be told `headerShown: false`. The trap is that **`headerShown` is
 * not inherited**: it is read per navigator from that navigator's own
 * `screenOptions`, and a nested stack with no `screenOptions` falls back to
 * the library default, which is `true`.
 *
 * That is exactly what happened on Home. Only the two top-level shells (Login
 * and the picker's stack) passed `stackScreenOptions`, so the five tab stacks
 * declared in `App.tsx` — Home, Sheets, Inbox, Stock, More — each rendered
 * React Navigation's own header: the route name centred at 17 pt, above our
 * `AppHeader`, with the content pushed down beneath it. This test walks
 * `App.tsx` and fails if any `.Navigator` ever loses its options again,
 * because the failure mode is invisible in every other test and obvious on a
 * device.
 */

const APP = path.join(__dirname, '..', '..', '..', 'App.tsx');
const NAVIGATION = path.join(
  __dirname,
  '..',
  '..',
  'platform',
  'navigation.ts',
);

const src = fs.readFileSync(APP, 'utf8');
const nav = fs.readFileSync(NAVIGATION, 'utf8');

type Navigator = {
  name: string;
  /** The opening tag, up to the first child screen. */
  open: string;
  /** The whole navigator element. */
  body: string;
  /** Just above the opening tag: the component that renders it. */
  head: string;
};

const navigators = (): Navigator[] => {
  const out: Navigator[] = [];
  const re = /<([A-Za-z]+)\.Navigator\b/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src))) {
    const name = m[1];
    // Attributes may span lines and contain `>` (a `tabBar` render prop does),
    // so stop at the first child `<X.Screen` rather than at the first `>`.
    const firstChild = src.indexOf(`<${name}.Screen`, m.index);
    const open = src.slice(m.index, firstChild < 0 ? m.index + 400 : firstChild);
    const close = src.indexOf(`</${name}.Navigator>`, m.index);
    out.push({
      name,
      open,
      body: src.slice(m.index, close < 0 ? m.index + 400 : close),
      head: src.slice(Math.max(0, m.index - 200), m.index),
    });
  }
  return out;
};

/** What a navigator's opening tag passes as `screenOptions`. */
const screenOptionsValue = (open: string): string | null => {
  const m = /screenOptions=\{([\s\S]*?)\}/.exec(open);
  return m ? m[1].trim() : null;
};

const ALL = navigators();

describe('every navigator is headerless', () => {
  it('finds all eight navigators: two top-level stacks, one tab bar, five stacks', () => {
    expect(ALL.map(n => n.name)).toEqual([
      'AuthStack',
      'PickerStack',
      'Tab',
      'HomeStack',
      'SheetsStack',
      'InboxStack',
      'StockStack',
      'MoreStack',
    ]);
  });

  it('gives every navigator its own screenOptions', () => {
    // The defect in one line: a navigator with no screenOptions at all
    // inherits nothing and falls back to the library header.
    const bare = ALL.filter(n => screenOptionsValue(n.open) === null);
    expect(bare.map(n => n.name)).toEqual([]);
  });

  it('gives every stack the shared headerless options', () => {
    const stacks = ALL.filter(n => n.name.endsWith('Stack'));
    expect(stacks.length).toBe(7);
    for (const n of stacks) {
      // `stack` (from the `useStackOptions` hook) for the five tab stacks,
      // `stack` / `pickerStack` for the two top-level shells. All of them
      // derive from `stackScreenOptions`, whose base sets `headerShown: false`.
      expect(screenOptionsValue(n.open)).toMatch(/^(stack|pickerStack)$/);
    }
  });

  it('gives the tab navigator the headerless tab options', () => {
    const tab = ALL.find(n => n.name === 'Tab');
    expect(tab).toBeDefined();
    expect(screenOptionsValue(tab!.open)).toBe('tabs');
    expect(src).toContain('tabScreenOptions(color)');
  });

  it('never re-enables a header on an individual screen', () => {
    // `headerShown: true` anywhere in App.tsx would undo all of the above.
    expect(src).not.toMatch(/headerShown:\s*true/);
  });

  it('renders the tab bar through the platform renderer, not tabBarStyle', () => {
    const tab = ALL.find(n => n.name === 'Tab');
    expect(tab!.open).toContain('tabBar={props => <TabBar {...props} />}');
    expect(tab!.open).not.toContain('tabBarStyle');
  });

  it('hides the bar from the Tab.Screen, never from a stack screen', () => {
    // The Step 3 caveat: `tabBarStyle` casts on native-stack screens never
    // reach the tab navigator, so the hiding lives in each tab's options
    // function (`hiddenFor`, tested in tabHide.test.ts) and the renderer
    // returns null for it (tested in tabBarMetrics.test.ts).
    expect(src).not.toContain('flowOptions');
    const stackScreens = src.match(/<[A-Za-z]+Stack\.Screen\b[\s\S]*?\/>/g) ?? [];
    expect(stackScreens.length).toBeGreaterThan(0);
    expect(stackScreens.filter(el => el.includes('tabBarStyle'))).toEqual([]);
    const tab = ALL.filter(n => n.name === 'Tab')[0];
    expect(tab.body).toMatch(/hiddenFor\(route\)/);
  });
});

describe('the shared stack options', () => {
  it('turn the library header off at the base, so every screen inherits it', () => {
    expect(nav).toMatch(/const base[\s\S]*?headerShown:\s*false/);
  });

  it('are what the five nested stacks are given', () => {
    // The hook exists so the five stacks cannot drift apart from each other.
    expect(src).toMatch(
      /const useStackOptions[\s\S]*?stackScreenOptions\(color\)/,
    );
    for (const n of ALL) {
      // The tab navigator gets `tabScreenOptions`; the two top-level shells
      // build theirs in `RootNavigator`. The five nested stacks share the hook.
      if (n.name === 'Tab' || n.name === 'AuthStack' || n.name === 'PickerStack') {
        continue;
      }
      expect(n.head).toContain('useStackOptions()');
      expect(n.head).toContain('const stack =');
    }
  });

  it('memoise the options, so a re-render does not re-diff them', () => {
    expect(src).toMatch(/useStackOptions[\s\S]*?useMemo\(/);
    expect(src).toMatch(/const tabs = useMemo\(\(\) => tabScreenOptions\(color\)/);
  });

  it('keep the status-bar ownership intact', () => {
    // headerShown: false must not drag the status-bar options out with it.
    expect(nav).toMatch(/statusBarStyle:\s*statusBarStyleFor\(c\)/);
  });
});
