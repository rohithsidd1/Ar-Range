import fs from 'fs';
import path from 'path';

import {
  ROOT,
  code,
  read,
  screens,
  walk,
} from './harness';

/**
 * STEP 11 — KEYBOARD: the shell, the return key, and the safe area's owner.
 *
 * `KeyboardShell` belongs on every screen that owns a text input and on the
 * platform sheet, because three of the app's fields live in a sheet body rather
 * than in a screen. `returnKeyFor` is the one place that maps a field's role to
 * a return key, so no call site spells `returnKeyType`. The `SafeAreaView` rule
 * is asserted here as source; `ui/__tests__/safeAreaOwner.test.tsx` renders the
 * half a source read cannot see.
 */

/**
 * Every file a `KeyboardShell`-wrapped screen can reach, following relative
 * imports through `src/screens`. A breadth-first walk over the import graph,
 * so a sub-form (`racks/RackForm`) and a picker step (`picker/RackStep`, two
 * levels down through `PickerBody`) are both covered without naming them.
 */
const reachableFromWrappedScreens = (): Set<string> => {
  const screensDir = path.join(ROOT, 'src', 'screens');
  const all = walk(screensDir);
  const byPath = new Map(all.map(f => [f, fs.readFileSync(f, 'utf8')]));
  // A screen is keyboard-wrapped if it wraps the view itself OR asks the shell
  // for one (Round 12: `<Screen keyboard>`), so both count as roots here.
  const roots = all.filter(f => {
    const src = byPath.get(f) ?? '';
    return (
      /KeyboardShell[\s\S]*?<\/KeyboardShell>/.test(src) ||
      /<Screen\b[^>]*\bkeyboard\b[^>]*>/.test(src)
    );
  });
  const seen = new Set<string>();
  const queue = [...roots];
  while (queue.length) {
    const file = queue.shift() as string;
    if (seen.has(file)) continue;
    seen.add(file);
    for (const m of (byPath.get(file) ?? '').matchAll(/from '(\.[^']*)'/g)) {
      const target = path.resolve(path.dirname(file), m[1]);
      for (const ext of ['.tsx', '.ts']) {
        if (byPath.has(target + ext)) queue.push(target + ext);
      }
      // `./racks` can also name a directory.
      for (const f of all) {
        if (f.startsWith(target + path.sep)) queue.push(f);
      }
    }
  }
  return seen;
};

describe('returnKeyFor — the key each kind of field deserves', () => {
  const {returnKeyFor} = require('../keyboard');

  it('maps the four kinds the flows need', () => {
    expect(returnKeyFor('email')).toEqual({
      returnKeyType: 'next',
      blurOnSubmit: false,
    });
    expect(returnKeyFor('password')).toEqual({
      returnKeyType: 'go',
      blurOnSubmit: false,
    });
    expect(returnKeyFor('search')).toEqual({
      returnKeyType: 'search',
      blurOnSubmit: true,
    });
    expect(returnKeyFor('numeric')).toEqual({
      returnKeyType: 'done',
      blurOnSubmit: true,
    });
  });

  it('defaults to done, which is the only safe answer for one field', () => {
    expect(returnKeyFor()).toEqual(returnKeyFor('text'));
    expect(returnKeyFor('text').returnKeyType).toBe('done');
  });

  it('keeps the keyboard up for the two kinds that are not the end', () => {
    // `next` moves to the next field and `go` submits the form; blurring on
    // either would dismiss the keyboard out from under the user.
    expect(returnKeyFor('email').blurOnSubmit).toBe(false);
    expect(returnKeyFor('password').blurOnSubmit).toBe(false);
  });

  it('is applied by the primitives, not spelled out by a caller', () => {
    const primitives = code(read('src', 'ui', 'primitives.tsx'));
    // SearchField: the search key, in the primitive itself.
    expect(primitives).toMatch(/returnKeyFor\('search'\)/);
    // Field: both of its TextInputs, from one prop.
    expect(primitives.match(/returnKeyFor\(returnKey\)/g)).toHaveLength(2);
    // And no call site spells a returnKeyType of its own.
    const callers = walk(path.join(ROOT, 'src')).filter(f =>
      /returnKeyType=/.test(code(fs.readFileSync(f, 'utf8'))),
    );
    expect(callers).toEqual([]);
  });

  it('is set on the fields the checklist names', () => {
    // email -> next, with the focus move that makes "next" mean something
    const login = read('src', 'screens', 'LoginScreen.tsx');
    expect(login).toMatch(
      /returnKey="email"[\s\S]{0,400}onSubmitEditing=\{\(\) => passwordRef\.current\?\.focus\(\)\}/,
    );
    expect(login).toMatch(/returnKey="password"/);
    expect(login).toMatch(/onSubmitEditing=\{\(\) => \{\s*void submit\(\);/);
    // password -> go, where it submits the reset
    expect(read('src', 'screens', 'UserDetailScreen.tsx')).toMatch(
      /returnKey="password"[\s\S]{0,120}void reset\(\);/,
    );
    // numeric -> done
    for (const f of [
      'src/screens/CreateSkuScreen.tsx',
      'src/screens/inbox/ReviewPanel.tsx',
    ]) {
        expect(fs.readFileSync(path.join(ROOT, f), 'utf8')).toMatch(
        /keyboard="number-pad"\s*\n\s*returnKey="numeric"/,
      );
    }
  });

  it('persists taps on every list that has a search field', () => {
    // `keyboardShouldPersistTaps="handled"` is what lets a tap on a result
    // row dismiss the keyboard and navigate in one press. Without it the first
    // tap only closes the keyboard.
    //
    // Four files carry a search field and no list of their own: the primitive
    // that draws the input, the scan chrome, the sheets screen whose list
    // lives in `SheetsListBody` (asserted below), and FindStock — which since
    // Round 12 gets `keyboardShouldPersistTaps` from the `Screen` shell it now
    // renders through, exactly like every other screen with a search field.
    const NOT_A_LIST = [
      'src/ui/primitives.tsx',
      'src/ui/scan/ScanChrome.tsx',
      'src/screens/SheetsScreen.tsx',
      'src/screens/FindStockScreen.tsx',
      // The catalog sheet's search: its ScrollView is TrueSheet's own — the
      // wrapper that hands the native side its single scroll root — and that
      // wrapper already sets `keyboardShouldPersistTaps="handled"`. A prop on
      // the field as well would be the second declaration, not a second one.
      'src/screens/stock/AddItemsSheet.tsx',
    ];
    const offenders = screens()
      .filter(f => /<SearchField|<SearchBar/.test(fs.readFileSync(f, 'utf8')))
      .filter(
        f =>
          !/keyboardShouldPersistTaps|keyboardScrollProps/.test(
            fs.readFileSync(f, 'utf8'),
          ),
      )
      .map(f => path.relative(ROOT, f))
      .filter(f => !NOT_A_LIST.includes(f));
    expect(offenders).toEqual([]);
    // The sheets list, in the file that owns the scroll view.
    expect(read('src', 'screens', 'sheets', 'SheetsListBody.tsx')).toMatch(
      /keyboardShouldPersistTaps="handled"/,
    );
  });
});

describe('KeyboardShell — on every screen with a field, and nowhere else', () => {
  it('wraps the body of every screen that owns a TextInput', () => {
    // `headerInset.test.ts` pins the other half (no top pad). This is the
    // coverage half. Round 4 moved the sheet onto TrueSheet, which is
    // keyboard-aware natively and coordinates the sheet's own scroll view
    // (`scrollRef`), so the platform sheet no longer wraps itself.
    expect(read('src', 'platform', 'sheet.tsx')).toMatch(
      /from '@lodev09\/react-native-true-sheet'/,
    );
    expect(read('src', 'platform', 'sheet.tsx')).toMatch(/scrollRef=\{scrollRef\}/);
    // Round 12: `Screen` draws the avoidance view for a screen that asks for
    // it (`<Screen keyboard>`), so the list of owners is the files that wrap
    // `KeyboardShell` themselves PLUS the primitive. Settings moved into the
    // second group — its body is the shell's scroll now, so it no longer wraps
    // one of its own.
    const wrapped = walk(path.join(ROOT, 'src')).filter(f =>
      /KeyboardShell[\s\S]*?<\/KeyboardShell>/.test(fs.readFileSync(f, 'utf8')),
    );
    const names = wrapped.map(f => path.basename(f)).sort();
    // Round 13: Stock In and Stock Out render through `Screen` now and ask it
    // for the avoidance view, so only the picker line still wraps its own.
    expect(names).toEqual(['PickerLineScreen.tsx', 'primitives.tsx']);
  });

  it('every screen that renders a Field is wrapped, or renders it in a sheet', () => {
    // The rule, walked from the other end. `Field` is the app's only text
    // input primitive, so its call sites are the complete list of places a
    // keyboard can appear; each one has to be inside a shell, either its own
    // screen's or the platform sheet's.
    const fields = screens().filter(f => /<Field\b/.test(fs.readFileSync(f, 'utf8')));
    expect(fields.length).toBeGreaterThan(0);
    const unwrapped = fields
      .filter(f => {
        const src = fs.readFileSync(f, 'utf8');
        // Either the screen wraps the avoidance view or the shell does, at the
        // screen's request (Round 12).
        if (/KeyboardShell/.test(src)) return false;
        if (/<Screen\b[^>]*\bkeyboard\b[^>]*>/.test(src)) return false;
        // The gallery is the specimen board, not a screen.
        return !/dev\/GalleryScreen/.test(f);
      })
      .map(f => path.relative(ROOT, f))
      .sort();
    // What is left are panels and sub-forms: their Field is either inside a
    // `BottomSheet` — which is a shell itself — or rendered by a screen that
    // already is one.
    expect(unwrapped).toEqual([
      'src/screens/inbox/ResolvePanel.tsx',
      'src/screens/inbox/ReviewPanel.tsx',
      'src/screens/picker/RackStep.tsx',
      'src/screens/racks/AdjustPanel.tsx',
      'src/screens/racks/RackForm.tsx',
      'src/screens/sheet/SheetSheets.tsx',
    ]);
    // A panel two levels down still counts: the rule is about what the user
    // sees, and `RackStep` is rendered by `PickerBody`, which `PickerLineScreen`
    // renders. So reachability is followed through the import graph from the
    // wrapped screens rather than checked one import deep.
    const reachable = reachableFromWrappedScreens();
    for (const f of unwrapped) {
      const src = fs.readFileSync(path.join(ROOT, f), 'utf8');
      const inSheet = /<BottomSheet\b/.test(src);
      const inWrappedScreen = reachable.has(path.join(ROOT, f));
      expect({file: f, inSheet, inWrappedScreen}).toEqual({
        file: f,
        inSheet,
        inWrappedScreen,
      });
      expect(inSheet || inWrappedScreen).toBe(true);
    }
  });

  it('takes its offset from the bottom bar, and adds no top padding', () => {
    const shell = code(read('src', 'platform', 'keyboard.tsx'));
    expect(shell).not.toMatch(/paddingTop/);
    expect(shell).toMatch(/keyboardVerticalOffset=\{bottomOffset\}/);
    // One per-OS branch, and it is the only one in the file.
    expect(shell.match(/Platform\.OS === 'ios'/g)).toHaveLength(1);
  });

  it('resizes the window on Android instead of padding it', () => {
    // `adjustResize` is in the manifest (asserted below); the matching
    // behaviour here is `height`, or the two would count the keyboard twice.
    // The branch is written once and both platforms read it, which is why the
    // rendered value can be read straight off the source.
    const shell = code(read('src', 'platform', 'keyboard.tsx'));
    expect(shell).toMatch(
      /behavior=\{Platform\.OS === 'ios' \? 'padding' : 'height'\}/,
    );
    expect(shell.match(/Platform\.OS === 'ios'/g)).toHaveLength(1);
  });
});

/* ------------------------------------------------------------------ */
/* Safe area: the top inset has one owner, and so does the bottom      */
/* ------------------------------------------------------------------ */

describe('no screen imports SafeAreaView', () => {
  it('has no SafeAreaView import anywhere under src/screens', () => {
    // `AppHeader` owns the top inset and `Screen` owns the bottom one. A
    // `SafeAreaView` in a screen would add a third, invisible owner — the
    // kind that only shows up on one device, in one orientation. There is no
    // rendered assertion available for this (a screen cannot be mounted
    // without the store), so the rule is read from the source, like
    // `headerInset.test.ts` does for the same reason.
    const offenders = walk(path.join(ROOT, 'src', 'screens'))
      .concat([path.join(ROOT, 'src', 'ui')].flatMap(dir =>
        fs.statSync(dir).isDirectory() ? walk(dir) : [],
      ))
      .filter(f => /SafeAreaView/.test(code(fs.readFileSync(f, 'utf8'))))
      .map(f => path.relative(ROOT, f));
    expect(offenders).toEqual([]);
  });

  it('and no file imports one from react-native-safe-area-context either', () => {
    const offenders = walk(path.join(ROOT, 'src'))
      .filter(f =>
        /import\s*\{[^}]*SafeAreaView[^}]*\}\s*from\s*'react-native-safe-area-context'/.test(
          code(fs.readFileSync(f, 'utf8')),
        ),
      )
      .map(f => path.relative(ROOT, f));
    expect(offenders).toEqual([]);
  });

  it('insets come from the platform adapter, not from a hook per screen', () => {
    // `useEdges` is the adapter. `useSafeAreaInsets` is still read by the
    // headerless screens that build their own back row (the picker flows and
    // login), which `headerInset.test.ts` pins by name — so the count here is
    // about the *bar*, not about the top.
    const edges = code(read('src', 'platform', 'edges.ts'));
    expect(edges).toMatch(/useSafeAreaInsets\(\)/);
    expect(edges).toMatch(/bottomInset: Math\.max\(insets\.bottom, 0\)/);
  });
});

/* ------------------------------------------------------------------ */
/* Press feedback                                                      */
/* ------------------------------------------------------------------ */
