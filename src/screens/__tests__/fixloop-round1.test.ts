import fs from 'fs';
import path from 'path';

import {racksStrings} from '../racks/strings';
import {activeSheets, recentSheets} from '../../store/selectors';

/**
 * FIX LOOP ROUND 1 — one regression test per defect row (#4–#12 live here;
 * #1–#3 live in `src/navigation/__tests__`: the tab-name collision test in
 * `tabShell.test.ts` and the StockIn params + Find/Racks/Catalog/History
 * alias tests in `go.test.ts`).
 *
 * Source-shape assertions follow the repo's screen-suite convention (screens
 * cannot be rendered in jest); copy assertions import the strings maps
 * directly, so they would have failed on the device copy before the fix.
 */

const read = (f: string): string =>
  fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

const more = read('MoreScreen.tsx');
const history = read('HistoryScreen.tsx');
const stock = read('StockScreen.tsx');
const home = read('HomeScreen.tsx');
const cards = read('inventory/ItemCards.tsx');
const primitives = fs.readFileSync(
  path.join(__dirname, '..', '..', 'ui', 'primitives.tsx'),
  'utf8',
);
const sheetsBody = read('sheets/SheetsListBody.tsx');
const sheetCard = read('sheets/SheetCard.tsx');

describe('round 1 #4 — Home pull-to-refresh cannot stick', () => {
  it('clears its own pulling flag in a finally', () => {
    // Round 12 moved the flag into `Screen`, which is the only place a
    // `RefreshControl` is drawn now — so the guarantee is asserted where the
    // flag lives, and Home is asserted to hand its state over.
    const primitives = fs.readFileSync(
      path.join(__dirname, '..', '..', 'ui', 'primitives.tsx'),
      'utf8',
    );
    expect(primitives).toMatch(/const \[pulling, setPulling\] = useState\(false\)/);
    expect(primitives).toMatch(/finally \{\s*\n?\s*setPulling\(false\);/);
    expect(primitives).toMatch(/refreshing=\{pulling\}/);
    // And Home no longer keeps a second copy of the same bug.
    expect(home).toMatch(/liveState=\{liveState\}/);
    expect(home).not.toMatch(/refreshing=\{pulling\}/);
  });
});

describe('round 1 #5 — More header owns the top inset', () => {
  it('draws AppHeader instead of a hand-rolled padded view', () => {
    expect(more).toMatch(/<AppHeader title=\{s\.title\} variant="root" \/>/);
    expect(more).not.toMatch(/paddingTop: 0/);
  });
});

describe('round 1 #6 — Racks copy has no double prefix and pluralises', () => {
  it('does not prefix a zone that already carries it', () => {
    expect(racksStrings.zoneGroup('A')).toBe('Zone A');
    expect(racksStrings.zoneGroup('Zone A')).toBe('Zone A');
  });

  it('uses the singular for one rack', () => {
    expect(racksStrings.zoneCount(1)).toBe('1 rack');
    expect(racksStrings.zoneCount(2)).toBe('2 racks');
  });
});

describe('round 1 #7 — History section header prints the date once', () => {
  it('omits the meta when the title already is the date', () => {
    expect(history).toMatch(
      /meta=\{title === section\.day \? undefined : section\.day\}/,
    );
  });

  it('keeps the history rack pill on the staff size', () => {
    expect(cards).toMatch(/<RackTag code=\{rack\} picker=\{false\} \/>/);
  });
});

describe('round 1 #8 — Sheets board is never a bare strip', () => {
  it('shows the empty state when no section survives the filter', () => {
    expect(sheetsBody).toMatch(/if \(sections\.length === 0\)/);
  });

  it('keeps the free-picker discs from shrinking onto each other', () => {
    expect(sheetCard).toMatch(/flexShrink: 0/);
  });
});

describe('round 1 #9 — filter chips scroll with end padding', () => {
  it('gives the scrolling chip row gutter end padding', () => {
    expect(primitives).toMatch(
      /contentContainerStyle=\{\[styles\.chipRow, \{paddingRight: space\.x5\}\]\}/,
    );
  });

  it('lets the History filter scroll instead of clipping Adjust', () => {
    expect(history).not.toMatch(/<ChipRow\s*\n?\s*equal/);
  });
});

describe('round 1 #10 — password field keeps the 52 box', () => {
  it('fixes both field boxes and overlays the trailing node', () => {
    expect(primitives).toMatch(/field: \{[\s\S]*?height: 52,/);
    expect(primitives).toMatch(/fieldBox: \{[\s\S]*?height: 52,/);
    expect(primitives).toMatch(/fieldTrailing: \{[\s\S]*?position: 'absolute'/);
  });
});

describe('round 1 #11 — Recent sheets include finished work', () => {
  it('builds recent from active and recent sheets together', () => {
    const src = fs.readFileSync(
      path.join(__dirname, '..', 'home', 'data.ts'),
      'utf8',
    );
    expect(src).toMatch(
      /\[\.\.\.app\.activeSheets\(\), \.\.\.app\.recentSheets\(\)\]/,
    );
  });

  it('partitions sheets so active + recent covers every status', () => {
    const sheets = [
      {status: 'in_progress'},
      {status: 'open'},
      {status: 'completed'},
      {status: 'cancelled'},
    ] as Array<{status: string}> as never;
    const ids = (list: Array<{status: string}>) => list.map(s => s.status);
    const asSheets = sheets as unknown as Parameters<typeof activeSheets>[0];
    // Completed work is invisible to activeSheets — the old buildRecent source.
    expect(ids(activeSheets(asSheets) as Array<{status: string}>)).not.toContain(
      'completed',
    );
    // Together the two selectors cover the board, which is what buildRecent
    // now spreads before sorting by updatedAt.
    expect(
      [
        ...ids(activeSheets(asSheets) as Array<{status: string}>),
        ...ids(recentSheets(asSheets) as Array<{status: string}>),
      ].sort(),
    ).toEqual(['cancelled', 'completed', 'in_progress', 'open']);
  });
});

describe('round 1 #12 — signed qty lives in the trailing numeral', () => {
  it('titles the History row with the name and trails the signed qty', () => {
    expect(history).toMatch(/title=\{m\.name\}/);
    expect(history).not.toMatch(/title=\{`\$\{moveQtyLabel/);
    expect(history).toMatch(/qty=\{moveQtyLabel\(m\)\}/);
    expect(cards).toMatch(/qty\?: string;/);
  });

  it('reads the Stock sub-tab from the route param', () => {
    expect(stock).toMatch(/const paramTab = \(route\.params as/);
  });
});
