import fs from 'fs';
import path from 'path';

/**
 * THE NAVIGATOR DRAWS NO HEADER OF ITS OWN.
 *
 * The design draws its own headers (`AppHeader`), so every navigator in the
 * app must be told `headerShown: false`. The trap is that **`headerShown` is
 * not inherited**: it is read per navigator from that navigator's own
 * `screenOptions`, and a nested navigator with no `screenOptions` falls back
 * to the library default, which is `true`.
 *
 * Round 4 restructured the staff shell to tabs inside one root stack, so the
 * navigators are four now — AuthStack, PickerStack, the root stack and the
 * tab bar — and this test walks `App.tsx` and fails if any `.Navigator`
 * ever loses its options, because the failure mode is invisible in every
 * other test and obvious on a device.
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
};

/** What a navigator's opening tag passes as `screenOptions`. */
const screenOptionsValue = (open: string): string | null => {
  const m = /screenOptions=\{([\s\S]*?)\}/.exec(open);
  return m ? m[1].trim() : null;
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
    });
  }
  return out;
};

const ALL = navigators();

describe('every navigator is headerless', () => {
  it('finds all four navigators: two shells, one root stack, one tab bar', () => {
    expect(ALL.map(n => n.name)).toEqual([
      'AuthStack',
      'PickerStack',
      'RootStack',
      'Tab',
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
    expect(stacks.map(n => n.name).sort()).toEqual(
      ['AuthStack', 'PickerStack', 'RootStack'].sort(),
    );
    for (const n of stacks) {
      // `stack` derives from `stackScreenOptions`, whose base sets
      // `headerShown: false`.
      expect(screenOptionsValue(n.open)).toBe('stack');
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

  it('registers every detail exactly once at the root, never in a tab', () => {
    // Round 4: the Tabs navigator holds ONLY the five roots. A detail
    // registered under a tab would push onto a nested stack again.
    const tab = ALL.find(n => n.name === 'Tab')!;
    for (const screen of ['SheetDetail', 'Sku', 'RackDetail', 'StockIn', 'Users']) {
      expect(tab.body).not.toContain(`name="${screen}"`);
    }
    for (const root of ['HomeTab', 'SheetsTab', 'InboxTab', 'StockTab', 'MoreTab']) {
      expect(tab.body).toContain(`name="${root}"`);
    }
    const root = ALL.find(n => n.name === 'RootStack')!;
    expect(root.body).toContain('<RootStack.Screen name="Tabs"');
    for (const screen of ['SheetDetail', 'Sku', 'StockIn', 'Users', 'Gallery']) {
      expect(root.body).toContain(`name="${screen}"`);
    }
  });

  it('hides nothing per screen: details cover the bar by structure', () => {
    // `hiddenFor` is gone with the nested stacks; no screen carries a
    // `tabBarStyle` cast any more.
    expect(src).not.toContain('hiddenFor');
    expect(src).not.toContain('tabBarStyle');
    expect(nav).not.toMatch(/export const hiddenFor/);
  });
});

describe('the shared stack options', () => {
  it('turn the library header off at the base, so every screen inherits it', () => {
    expect(nav).toMatch(/const base[\s\S]*?headerShown:\s*false/);
  });

  it('memoise the options, so a re-render does not re-diff them', () => {
    expect(src).toMatch(/const tabs = useMemo\(\(\) => tabScreenOptions\(color\)/);
  });

  it('keep the status-bar ownership intact', () => {
    // headerShown: false must not drag the status-bar options out with it.
    expect(nav).toMatch(/statusBarStyle:\s*statusBarStyleFor\(c\)/);
  });
});
