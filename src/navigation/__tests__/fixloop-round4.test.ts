import fs from 'fs';
import path from 'path';

/**
 * FIX LOOP ROUND 4 — the two architecture rows.
 *
 * #1 tabs inside one root stack (App.tsx + navigation/*), #2 TrueSheet-backed
 * bottom sheet (platform/sheet.tsx).
 *
 * Source-assertion style is the repo convention (see `fixloop-round3.test.ts`):
 * `primitives.tsx` pulls in `lucide-react-native`, whose untranspiled `.mjs`
 * jest cannot parse, so layout and wiring are pinned as source. The pure
 * navigation plan and the sheet's size mapping are imported and run for real.
 */

const SRC = path.join(__dirname, '..', '..');
const ROOT = path.join(__dirname, '..', '..', '..');

const read = (...p: string[]): string =>
  fs.readFileSync(path.join(SRC, ...p), 'utf8');

const app = fs.readFileSync(path.join(ROOT, 'App.tsx'), 'utf8');

const walk = (dir: string): string[] =>
  fs.readdirSync(dir, {withFileTypes: true}).flatMap(e => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === '__tests__' ? [] : walk(p);
    return /\.(ts|tsx)$/.test(e.name) && !/\.test\./.test(e.name) ? [p] : [];
  });

/** The body of a named navigator element in App.tsx. */
const navigatorBody = (name: string): string => {
  const open = app.indexOf(`<${name}.Navigator`);
  const close = app.indexOf(`</${name}.Navigator>`);
  return open < 0 || close < 0 ? '' : app.slice(open, close);
};

/** Every `<X.Screen name="Y"` registered in a navigator body. */
const screensIn = (body: string): string[] =>
  [...body.matchAll(/<[A-Za-z]+\.Screen\s+name="([^"]+)"/g)].map(m => m[1]);

/** Strip comments, so prose describing a rule cannot trip it. */
const code = (src: string): string =>
  src
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1');

describe('round 4 #1 — tabs inside one root stack', () => {
  const {planGo} = require('../go');

  it('builds exactly one stack navigator for the staff shell', () => {
    // Five nested stacks meant five copies of every shared screen: a detail
    // pushed from another tab landed in the wrong history and back returned to
    // Home. One stack removes the ambiguity.
    const stacks = [...app.matchAll(/createNativeStackNavigator<\w+>\(\)/g)];
    expect(stacks).toHaveLength(3); // auth, root, picker
    expect(app).toContain('createNativeStackNavigator<StaffRootParamList>()');
  });

  it('registers the five tabs and every detail once, at the root', () => {
    const root = screensIn(navigatorBody('RootStack'));
    // No duplicates: one name, one registration.
    expect(new Set(root).size).toBe(root.length);
    expect(root[0]).toBe('Tabs');
    for (const screen of [
      'SheetDetail',
      'Sku',
      'RackDetail',
      'MoveDetail',
      'Notifications',
      'Settings',
      'Users',
      'UserDetail',
      'CreateUser',
      'StockIn',
      'StockOut',
      'CreateRack',
      'EditRack',
      'CreateSku',
      'RackQr',
      'RackLabels',
      'FindScan',
      'Gallery',
    ]) {
      expect(root).toContain(screen);
    }
  });

  it('holds only the five tab roots in the tab navigator', () => {
    const tabs = screensIn(navigatorBody('Tab'));
    expect(tabs).toEqual([
      'HomeTab',
      'SheetsTab',
      'InboxTab',
      'StockTab',
      'MoreTab',
    ]);
    // Nothing else can hide under a tab now, so `hiddenFor` has nothing to do.
    expect(app).not.toContain('hiddenFor');
  });

  it('names a tab component per tab, not a nested stack', () => {
    // Each tab's `component` is the tab root screen itself — the five
    // `*StackNav` wrappers are gone.
    const body = navigatorBody('Tab');
    expect(body).toMatch(/name="HomeTab"\s*\n?\s*component=\{HomeB\}|name="HomeTab" component=\{HomeB\}/);
    expect(body).toMatch(/name="SheetsTab"\s*\n?\s*component=\{SheetsB\}|name="SheetsTab" component=\{SheetsB\}/);
    expect(body).toMatch(/name="InboxTab"\s*\n\s*component=\{InboxB\}/);
    expect(body).toMatch(/name="StockTab" component=\{StockB\}/);
    expect(body).toMatch(/name="MoreTab" component=\{MoreB\}/);
    expect(body).not.toMatch(/StackNav/);
  });

  it('leaves the picker shell untouched: one stack, no tabs', () => {
    const picker = screensIn(navigatorBody('PickerStack'));
    expect(picker).toEqual([
      'PickerHome',
      'PickerLine',
      'PickerProblem',
      'Notifications',
      'Settings',
    ]);
  });

  it('deletes the tab-ownership tables that drove the nesting', () => {
    const types = read('navigation', 'types.ts');
    expect(types).not.toMatch(/TAB_FOR/);
    expect(types).not.toMatch(/TAB_STACKS/);
    expect(types).not.toMatch(/FLOW_ROUTES/);
    expect(types).not.toMatch(/HomeStackParamList|StockStackParamList/);
    // The five roots are the only name → tab mapping left.
    expect(types).toMatch(/TAB_ROOT/);
    expect(read('navigation', 'go.ts')).not.toMatch(/TAB_FOR|TAB_STACKS/);
    expect(read('push', 'routing.ts')).not.toMatch(/TAB_FOR|tabForScreen/);
    expect(read('platform', 'navigation.ts')).not.toMatch(/hiddenFor/);
  });

  it('navigates every detail by name — no owning-tab lookup', () => {
    // The defect in one line: `go` used to nest under `TAB_FOR`'s tab.
    for (const [screen, params] of [
      ['SheetDetail', {id: 'sh1'}],
      ['Sku', {code: 'SKU1'}],
      ['RackDetail', {code: 'A-01'}],
      ['Users', undefined],
      ['Settings', undefined],
      ['CreateSku', {barcode: 'x'}],
    ] as const) {
      expect(params === undefined ? planGo(screen) : planGo(screen, params)).toEqual(
        params === undefined
          ? {kind: 'direct', name: screen}
          : {kind: 'direct', name: screen, params},
      );
    }
  });

  it('switches tabs only for the five roots', () => {
    expect(planGo('Sheets', {filter: 'in'})).toEqual({
      kind: 'tab',
      tab: 'SheetsTab',
      params: {filter: 'in'},
    });
    expect(planGo('Stock', {tab: 'find'})).toEqual({
      kind: 'tab',
      tab: 'StockTab',
      params: {tab: 'find'},
    });
  });

  it('returns to the tab that opened a detail, and never to Home', () => {
    // Back is the previous screen, always: `canGoBack` is the ROOT index, and
    // the tab index is never history. A tab root has nothing to pop, so back
    // switches tab or exits.
    const {backContextFrom, resolveBack} = require('../../platform/back');
    const tabs = {index: 0, routes: [{name: 'HomeTab'}, {name: 'SheetsTab'}]};
    const withDetail = {
      index: 1,
      routes: [
        {name: 'Tabs', state: {index: 1, routes: tabs.routes}},
        {name: 'SheetDetail'},
      ],
    };
    expect(backContextFrom(withDetail, {shell: 'tabs'})).toEqual({
      tab: undefined,
      canGoBack: true,
      homeTab: 'HomeTab',
    });
    // At the Sheets tab root: no pop, and not Home, so back switches tab.
    const atSheets = backContextFrom(
      {index: 0, routes: [{name: 'Tabs', state: {index: 1, routes: tabs.routes}}]},
      {shell: 'tabs'},
    );
    expect(atSheets.tab).toBe('SheetsTab');
    expect(resolveBack(atSheets)).toBe('home-tab');
    // Home itself exits rather than switching.
    expect(
      resolveBack(backContextFrom(withDetail, {shell: 'tabs', homeTab: 'SheetsTab'})),
    ).toBe('default');
  });

  it('keeps tab state: switching tabs never touches the root stack', () => {
    // `useRootBack` navigates `Tabs` with a nested screen, so a tab switch is
    // a nested navigate rather than a push — which is what preserves each
    // tab's own state.
    const back = read('platform', 'back.ts');
    expect(back).toMatch(/ref\.navigate\('Tabs', \{screen: HOME_TAB\}\)/);
    expect(read('ui', 'overlays.tsx')).toMatch(
      /navigation\.navigate\('Tabs' as never, \{\s*\n\s*screen: plan\.tab/,
    );
  });

  it('resets a crash back to the Home tab inside Tabs', () => {
    // `Home` is a tab now, not a root route: a reset naming it would land on
    // no screen at all.
    const crash = read('ui', 'ErrorBoundary.tsx');
    expect(crash).toMatch(
      /routes: \[\{name: 'Tabs', params: \{screen: 'HomeTab'\}\}\]/,
    );
  });

  it('push targets are root screens again', () => {
    const routing = read('push', 'routing.ts');
    expect(routing).not.toMatch(/tab: TabName/);
    expect(routing).not.toMatch(/target\.tab/);
    expect(routing).toMatch(/screen: 'SheetDetail'/);
    expect(routing).toMatch(/screen: 'Sku'/);
    expect(routing).toMatch(/screen: 'Inbox'/);
  });

  it('types the tab screens against the tab param list', () => {
    // A tab root receives `BottomTabScreenProps<TabParamList, …>`; typed
    // against the root list the navigator would not accept them.
    for (const [file, name] of [
      ['HomeScreen.tsx', 'HomeTab'],
      ['SheetsScreen.tsx', 'SheetsTab'],
      ['MoreScreen.tsx', 'MoreTab'],
    ] as const) {
      const src = read('screens', file);
      expect(src).toMatch(
        new RegExp(`BottomTabScreenProps<TabParamList, '${name}'>`),
      );
    }
    for (const file of ['StockScreen.tsx', 'inbox/InboxScreen.tsx'] as const) {
      expect(read('screens', file)).toMatch(/BottomTabScreenProps<TabParamList, '(StockTab|InboxTab)'>/);
    }
  });
});

describe('round 4 #2 — the sheet is TrueSheet', () => {
  const sheet = read('platform', 'sheet.tsx');
  // The size mapping is pure and lives in its own module, so it RUNS here.
  // `sheet.tsx` itself cannot be imported — theme pulls AsyncStorage and
  // `ui/Icon` pulls lucide-react-native's untranspiled `.mjs`, neither of which
  // jest can load — so the component is pinned as source below.
  const {SHEET_SIZES, sheetSizeIndex} = require('../../platform/sheetSizes');

  it('renders TrueSheet with the auto + large sizes', () => {
    expect(sheet).toMatch(/from '@lodev09\/react-native-true-sheet'/);
    expect(sheet).toMatch(/<TrueSheet/);
    expect(sheet).toMatch(/sizes=\{SIZES\}/);
    expect([...SHEET_SIZES]).toEqual(['auto', 'large']);
    // Round 7: the sizes constant is typed against the INSTALLED v2 props,
    // so a library rename fails the compile instead of passing an unknown
    // prop to the native view.
    expect(sheet).toMatch(
      /const SIZES: TrueSheetProps\['sizes'\] = \[\.\.\.SHEET_SIZES\];/,
    );
    expect(
      packageJson().dependencies['@lodev09/react-native-true-sheet'],
    ).toBeTruthy();
  });

  it('opens choice sheets auto and form sheets large', () => {
    expect(sheetSizeIndex(['content'])).toBe(0);
    expect(sheetSizeIndex(['content', 'half'])).toBe(0);
    expect(sheetSizeIndex(['content', 'half', 'full'])).toBe(1);
    // An empty detent list must not read as a form sheet.
    expect(sheetSizeIndex([])).toBe(0);
    // Round 5 #3: the choice/form split is explicit at the call sites, so it
    // is enumerable. Every caller that passes `detents` opens `large`; every
    // choice/list sheet passes none and opens `auto`. A form sheet opening
    // `auto` is exactly the wrong-height symptom from the log.
    const callers = walk(SRC)
      .filter(f => /detents=/.test(fs.readFileSync(f, 'utf8')))
      .map(f => path.relative(SRC, f))
      .sort();
    // (sorted; `screens/dev/…` sorts before `screens/inbox/…`)
    // FORM sheets (a Field, or tall input-driven content) -> large, plus the
    // pass-through in the primitive and the specimen board.
    expect(callers).toEqual([
      'screens/RackDetailScreen.tsx',
      'screens/UserDetailScreen.tsx',
      'screens/dev/gallery/GalleryScreen.tsx',
      'screens/inbox/ResolvePanel.tsx',
      'screens/inbox/ReviewPanel.tsx',
      'screens/racks/RackForm.tsx',
      'screens/sheet/SheetSheets.tsx',
      'screens/stock/InLineEditor.tsx',
      'screens/stock/OutLineEditor.tsx',
      'ui/primitives.tsx',
    ]);

    // No sheet declares a size of its own any more: a fixed height or
    // max-height inside a sheet fights the native measurement.
    const fixed = callers
      .filter(f => f !== 'ui/primitives.tsx')
      .filter(f =>
        /maxHeight:\s*\d{3}|height:\s*\d{3}/.test(
          fs.readFileSync(path.join(SRC, f), 'utf8'),
        ),
      );
    expect(fixed).toEqual([]);
  });

  it('dismisses on scrim, drag and back — natively', () => {
    expect(sheet).toMatch(/dismissible/);
    expect(sheet).toMatch(/onDismiss=\{onDismiss\}/);
    // The native dismissal clears the ready flag before reporting, so the
    // next open re-presents instead of talking to a dismissed sheet.
    // Round 5 #1: the native-ready flag is set ONCE and never cleared, so a
    // second open of the same sheet really presents again; only the echo guard
    // is per-dismissal.
    expect(sheet).toMatch(/nativeReadyRef\.current = true;/);
    expect(sheet).toMatch(/const onDismiss = useCallback\(\(\) => \{[\s\S]*?closingRef\.current\)?[\s\S]*?onClose\(\);/);
    expect(sheet).not.toMatch(/mountedRef/);
    // The hand-rolled pan and the JS back handler are both gone: the native
    // sheet owns scrim, drag and back. (Prose may name them; code must not.)
    expect(code(sheet)).not.toMatch(/PanResponder|registerBackHandler/);
    expect(code(sheet)).not.toMatch(/<Animated/);
  });

  it('is keyboard aware and scrolls through the native scroll ref', () => {
    expect(sheet).toMatch(/keyboardShouldPersistTaps="handled"/);
    expect(sheet).toMatch(/scrollRef=\{scrollRef\}/);
  });

  it('gives TrueSheet ONE child: the head sits inside the single column', () => {
    // Round 5 #2 collapsed the sheet to one content column. Round 6 found the
    // shape that fix left was still TWO layers: the head and the ScrollView
    // were SIBLINGS handed to TrueSheet, and TrueSheet's content container is
    // native-measured — it reports a content height and the native view sizes
    // and positions the sheet from it, so two independent children are two
    // independently measured layers and the head draws over the body.
    //
    // The invariant now: TrueSheet gets exactly one child element, the
    // column, and the handle is written inside it before the scroll root — so
    // the head still never scrolls away, and there is no second layer left to
    // overlap. The mounted suite proves the same thing structurally.
    // `<TrueSheet ` rather than `<TrueSheet`, because the type annotation
    // `useRef<TrueSheet>(null)` contains the bare string too.
    // The JSX expression braces come off with the comments, so what is left of
    // the block is elements and whitespace only.
    const body = code(sheet).replace(/\{\s*\}/g, '');
    expect(body.match(/<TrueSheet\s/g)).toHaveLength(1);
    // The props block ends at the `>` that closes the opening tag.
    const childrenStart = body.indexOf('>', body.indexOf('onDismiss={onDismiss}'));
    const childrenEnd = body.indexOf('</TrueSheet>');
    expect(childrenStart).toBeGreaterThan(-1);
    expect(childrenEnd).toBeGreaterThan(childrenStart);

    const children = body.slice(childrenStart + 1, childrenEnd);
    // The ONLY top-level element is the column: it opens the block, and the
    // block closes with its `</View>` — nothing follows but whitespace.
    expect(children.trim().startsWith('<View style={styles.column}>')).toBe(true);
    expect(children.trim().endsWith('</View>')).toBe(true);
    // So the handle is INSIDE the column (after it opens), and still above
    // the one scroll root.
    const columnIdx = children.indexOf('<View style={styles.column}>');
    const handleIdx = children.indexOf('styles.handleWrap');
    // `ref={scrollRef}` rather than `<ScrollView`, because the type
    // annotation `useRef<ScrollView>` matches the tag name too.
    const scrollIdx = children.indexOf('ref={scrollRef}');
    expect(handleIdx).toBeGreaterThan(columnIdx);
    expect(scrollIdx).toBeGreaterThan(handleIdx);
    // No sibling of the column: the old `styles.head` root is gone, and the
    // head's parts are not hoisted back to TrueSheet's own level. Matched with
    // the closing brace so `styles.headTitle` — the title's own flex — does not
    // read as the old root.
    expect(children).not.toContain('styles.head}');
    // Exactly ONE ScrollView element in the wrapper.
    expect(sheet.match(/<ScrollView\s/g)).toHaveLength(1);
  });

  it('renders the body for the opening size: scroll root iff large', () => {
    // Round 7, against the v2 `.d.ts`. The package exports NO scroll
    // component — a scrollable sheet is a plain RN `ScrollView` handed over
    // as `scrollRef`, which iOS pins to the content box on appear. Inside an
    // `auto`-sized sheet that scroll view has no bounded height: it stretches
    // over the head or reports a hypothetical size that breaks the `auto`
    // measurement. So the body follows `sheetSizeIndex(detents)`: `large`
    // mounts the one scroll root (and only then is there a ref to hand
    // over), `auto` mounts a plain `View` measured intrinsically.
    // One `<ScrollView` element in source, behind the size branch.
    expect(sheet.match(/<ScrollView\s/g)).toHaveLength(1);
    expect(sheet).toMatch(/\{large \? \(\s*<ScrollView/);
    // The scroll view is still the native sheet's: same ref prop, same
    // per-OS defaults, same keyboard contract.
    expect(sheet).toMatch(/scrollRef=\{scrollRef\}/);
    expect(sheet).toMatch(/\{\.\.\.scrollDefaults\}/);
    expect(sheet).toMatch(/keyboardShouldPersistTaps="handled"/);
    // And the `auto` branch is a plain View carrying the same bottom inset.
    expect(sheet).toMatch(/\) : \(\s*\/\/[\s\S]*?<View\s+style=\{\[/);
  });

  it('passes v2 prop names to the native view — `sizes`, never `detents`', () => {
    // Round 7: v2 declares `sizes?: SheetSize[]`; there is no `detents` prop
    // on `<TrueSheet>`. Our own `detents` prop is mapped through
    // `sheetSizeIndex` and must never leak onto the native view, and the
    // sizes constant is typed against the installed `TrueSheetProps` so a
    // library rename fails the compile.
    const props = code(sheet).replace(/\{\s*\}/g, '');
    // `<TrueSheet` plus a whitespace class: the type annotation
    // `useRef<TrueSheet>(null)` contains the bare string too.
    const tagStart = props.search(/<TrueSheet\s/);
    expect(tagStart).toBeGreaterThan(-1);
    const tag = props.slice(tagStart, props.indexOf('onDismiss={onDismiss}'));
    expect(tag).toMatch(/sizes=\{SIZES\}/);
    expect(tag).not.toMatch(/detents/);
    expect(sheet).toMatch(/const SIZES: TrueSheetProps\['sizes'\]/);
    expect(sheet).toMatch(/from '@lodev09\/react-native-true-sheet'/);
    // No escape hatches: if a prop does not type-check, it does not exist.
    expect(sheet).not.toMatch(/as any|as unknown|@ts-ignore|@ts-expect-error/);
  });

  it('does not let the native container compress the column', () => {
    // The other half of round 6. TrueSheet's content container sits inside a
    // native box given the CURRENT detent's height; a shrinkable container is
    // squeezed against it and its column overflows — the head's own layer,
    // drawn over the body. `flexShrink: 0` makes the column's INTRINSIC
    // height the thing reported.
    const content = /content:\s*\{[^}]*\}/.exec(sheet);
    expect(content).not.toBeNull();
    expect(content![0]).toMatch(/flexShrink:\s*0/);
  });

  it('never grows the content column — `auto` must be able to measure it', () => {
    // Round 5 #2: `flexGrow: 1` on the scroll content makes the child report a
    // hypothetical size instead of an intrinsic one, which is how `auto`
    // measures wrong and clips.
    const body = /body:\s*\{[^}]*\}/.exec(sheet);
    expect(body).not.toBeNull();
    expect(body![0]).not.toMatch(/flexGrow|height|minHeight/);
  });

  it('keeps the app\'s own handle, radius and bottom inset', () => {
    expect(sheet).toMatch(/width: 36, height: 4/);
    expect(sheet).toMatch(/cornerRadius=\{radius\.sheetTop\}/);
    expect(sheet).toMatch(/paddingBottom: Math\.max\(edges\.bottomInset, space\.x4\)/);
  });

  it('keeps the primitive API, so no screen changed', () => {
    // Every prop `primitives.tsx`'s BottomSheet passes is still accepted, and
    // no call site had to be edited: the platform sheet kept the same five.
    expect(sheet).toMatch(/visible: boolean;/);
    expect(sheet).toMatch(/onClose: \(\) => void;/);
    expect(sheet).toMatch(/title\?: string;/);
    expect(sheet).toMatch(/children: React\.ReactNode;/);
    expect(sheet).toMatch(/detents\?: Detent\[\];/);
    // And `Detent` is still the three-word union the callers type against.
    expect(read('platform', 'sheetSizes.ts')).toMatch(
      /export type Detent = 'content' \| 'half' \| 'full';/,
    );
    // No screen imports anything sheet-specific beyond the primitive.
    const screens = walk(path.join(SRC, 'screens'));
    expect(screens.length).toBeGreaterThan(0);
    expect(
      screens.filter(f => /platform\/sheet|platform\/sheetSizes|true-sheet/.test(
        fs.readFileSync(f, 'utf8'),
      )),
    ).toEqual([]);
  });

  it('routes every action-sheet caller through BottomSheet', () => {
    // ActionSheet/ReasonSheet are the store's UI overlays, rendered by
    // `GlobalOverlays` through the same primitive — no screen builds its own.
    const overlays = read('ui', 'overlays.tsx');
    expect(overlays).toMatch(/<BottomSheet/);
    expect(overlays).toMatch(/actionSheet\.actions\.map/);
    // And the primitive is a thin pass-through, so the API is one place.
    const primitives = read('ui', 'primitives.tsx');
    expect(primitives).toMatch(/BottomSheet as PlatformSheet/);
    expect(primitives).toMatch(/<PlatformSheet/);
  });

  it('deletes the hand-rolled geometry it replaced', () => {
    expect(fs.existsSync(path.join(SRC, 'platform', 'sheetMath.ts'))).toBe(false);
    // `index.ts` names it once, in the file-map comment that records the
    // deletion; nothing re-exports it.
    expect(read('platform', 'index.ts')).not.toMatch(/export \* from '\.\/sheetMath'/);
    expect(read('platform', '__tests__', 'platform.test.ts')).not.toMatch(
      /detentHeight|settleDetent|shouldDismiss|translateFor/,
    );
    // The PanResponder/detent maths is gone from the component too.
    expect(code(sheet)).not.toMatch(
      /PanResponder|detentHeight|translateFor|<Animated/,
    );
  });
});

const packageJson = (): {dependencies: Record<string, string>} =>
  JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));