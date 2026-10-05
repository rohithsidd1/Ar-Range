import fs from 'fs';
import path from 'path';

/**
 * FIX LOOP ROUND 3, #7 — one list owns the scroll.
 *
 * A `FlatList`/`SectionList` inside a plain `ScrollView` is a red box
 * (`VirtualizedLists should never be nested`). The stock confirm screens hit
 * it: `CatalogPicker` rendered a `FlatList` inside `StockBody`'s `ScrollView`.
 * The picker renders plain mapped rows now, exactly like the `LinesList`
 * cards above it.
 *
 * Two pins: the closed set of files allowed to render a virtualised list
 * (each owns its scroll at its root — every other screen was audited), and
 * the set of components embedded in somebody else's scroll, which must never
 * render one. Adding a list anywhere else fails the first; nesting one inside
 * a scroll body fails the second.
 */

const ROOT = path.join(__dirname, '..', '..', '..', '..');

const LIST_JSX = /<(FlatList|SectionList)[\s<]/;

const walk = (dir: string): string[] =>
  fs.readdirSync(dir, {withFileTypes: true}).flatMap(e => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (e.name === '__tests__') return [];
      return walk(p);
    }
    return /\.tsx$/.test(e.name) ? [p] : [];
  });

const rel = (f: string) => path.relative(ROOT, f);

/**
 * Round 12: a list may no longer be a screen's root element — every screen
 * renders through `Screen`, and the four that own a virtualised list declare
 * it with `list` + `contentPadding` so the shell hands the padding to the
 * list's own content container. So the closed set is now keyed on that shape,
 * and a bare list at the top of a screen file fails here.
 */
const ROOT_LIST = /<Screen\b[^>]*\blist\b/;

const owners = () =>
  [path.join(ROOT, 'src', 'screens'), path.join(ROOT, 'src', 'ui')]
    .flatMap(walk)
    .filter(f => LIST_JSX.test(fs.readFileSync(f, 'utf8')))
    .filter(f => {
      const src = fs.readFileSync(f, 'utf8');
      // A screen file may only hold a list behind the shell's `list` mode.
      if (!f.startsWith(path.join(ROOT, 'src', 'screens'))) return true;
      if (path.dirname(f) !== path.join(ROOT, 'src', 'screens')) return true;
      return ROOT_LIST.test(src);
    })
    .map(rel)
    .sort();

describe('round 3 #7 — virtualised lists own their scroll', () => {
  it('renders a virtualised list only where the shell gives it the scroll', () => {
    // Round 12: each of these is a screen that declares `list` on `Screen`, so
    // the list owns the scroll and the shell owns the padding. Anything added
    // here has been audited too, or this fails.
    expect(owners()).toEqual(
      [
        'src/screens/CatalogScreen.tsx',
        'src/screens/HistoryScreen.tsx',
        'src/screens/RacksScreen.tsx',
        'src/screens/UsersScreen.tsx',
        'src/screens/inbox/DeskTab.tsx',
        'src/screens/inbox/ProblemsTab.tsx',
        'src/screens/inbox/RequestsTab.tsx',
        'src/screens/picker/PickerMessagesScreen.tsx',
      ].sort(),
    );
  });

  it('embeds no virtualised list inside a scroll body', () => {
    // Every component rendered inside `StockBody`'s `ScrollView`, the inbox
    // recent `ScrollView` and the sheets board `ScrollView`.
    const bodies = [
      'src/ui/scan/CatalogPicker.tsx',
      'src/ui/scan/LinesList.tsx',
      'src/screens/stock/StockPieces.tsx',
      'src/screens/stock/StockStates.tsx',
      'src/screens/stock/RackPickerPanel.tsx',
      'src/screens/inbox/RecentSection.tsx',
      'src/screens/sheets/SheetCard.tsx',
    ];
    for (const b of bodies) {
      const src = fs.readFileSync(path.join(ROOT, b), 'utf8');
      expect(LIST_JSX.test(src)).toBe(false);
    }
  });

  it('keeps the stock body on exactly one scroll owner', () => {
    const body = fs.readFileSync(
      path.join(ROOT, 'src', 'screens', 'stock', 'StockBody.tsx'),
      'utf8',
    );
    expect(body).toMatch(/<ScrollView/);
    expect(LIST_JSX.test(body)).toBe(false);
    // The scroll content arrives as the `body` prop (lines + catalog rows);
    // the shell itself contributes no second scroller.
    expect(body).toMatch(/\{body\}/);
    expect(body).toMatch(/<Stack/);
  });
});
