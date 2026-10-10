import fs from 'fs';
import path from 'path';

/**
 * FIX LOOP ROUND 3 — one regression test per defect row.
 *
 * Source-assertion style (the repo convention: `primitives.tsx` pulls in
 * `lucide-react-native`, whose untranspiled `.mjs` jest cannot parse).
 * Each test below would have failed before its fix.
 */

const SRC = path.join(__dirname, '..', '..');
const ROOT = path.join(__dirname, '..', '..', '..');

const read = (...p: string[]): string =>
  fs.readFileSync(path.join(SRC, ...p), 'utf8');

const app = fs.readFileSync(path.join(ROOT, 'App.tsx'), 'utf8');

describe('round 3 #1 — the navigator shell is a memoised primitive', () => {
  it('reduces the store to login | picker | staff off the user id', () => {
    expect(app).toMatch(/export const shellModeFor/);
    expect(app).toMatch(
      /shellModeFor\(app\.me\?\.id, pickerOnly\)/,
    );
    // Branching or keying on the `me` object remounts the tree on every
    // 20 s poll (fresh row objects): the mode memo deps are the id + flag.
    expect(app).toMatch(/\[app\.me\?\.id, pickerOnly\]/);
    expect(app).not.toMatch(/key=\{[^}]*me[^}]*\}/);
  });

  it('memoises the stack options so a refresh hands no fresh object to diff', () => {
    expect(app).toMatch(
      /const stack = useMemo\(\(\) => stackScreenOptions\(color\), \[color\]\);/,
    );
  });

  it('renders one stable navigator per mode', () => {
    expect(app).toMatch(/if \(mode === 'login'\)/);
    expect(app).toMatch(/if \(mode === 'picker'\)/);
  });
});

/**
 * Round 3 #2 (the sheet is usable) was REPLACED by round 4 #2: the hand-rolled
 * Modal sheet is deleted and `BottomSheet` is now TrueSheet. Those assertions
 * live in `src/navigation/__tests__/fixloop-round4.test.ts`, which pins the
 * native module, its sizes and its native dismiss.
 */

describe('round 3 #3 — the Camera layers inside the plate', () => {
  const primitives = read('ui', 'primitives.tsx');
  const chrome = read('ui', 'scan', 'ScanChrome.tsx');
  const findScan = read('screens', 'FindScanScreen.tsx');

  it('renders the camera absoluteFill first, below reticle and hint', () => {
    expect(primitives).toMatch(/camera\?: React\.ReactNode;/);
    expect(primitives).toMatch(/finderCamera: \{\s*\n?.*absoluteFillObject/);
  });

  it('draws the plate background only without a camera', () => {
    expect(primitives).toMatch(
      /\.\.\.\(camera \? \{backgroundColor: 'transparent'\} : null\)/,
    );
  });

  it('feeds the Camera through the plate prop on both staff plates', () => {
    expect(chrome).toMatch(/camera=\{\s*\n\s*device && hasPermission \? \(/);
    expect(chrome).not.toMatch(/<\/Camera>\s*\n\s*<FinderPlate/);
    expect(findScan).toMatch(/camera=\{/);
  });

  it('keeps an explicit numeric height on the plate container', () => {
    expect(primitives).toMatch(/height: height \?\? slots\.finderPlate,/);
    // One height for the plate box and the plate inside it, so the two cannot
    // drift — `plateHeight` is the bare/full choice both are given.
    expect(chrome).toMatch(
      /const plateHeight = box === 'bare' \? slots\.finderStaffBare : slots\.finderStaff;/,
    );
    expect(chrome).toMatch(/height: plateHeight,/);
    expect(chrome).toMatch(/<FinderPlate\s*\n\s*size="staff"\s*\n\s*height=\{plateHeight\}/);
  });
});

describe('round 3 #4 — scroll bodies clear the tab bar', () => {
  const edges = read('platform', 'edges.ts');
  const rack = read('screens', 'RackDetailScreen.tsx');

  it('clears the bar plus the inset through one helper', () => {
    // Round 5 #4 superseded this: every one of those bodies moved ABOVE the
    // tabs, so the bar height became dead space and `tabListClearance` was
    // deleted. `src/platform/__tests__/systemBars.test.ts` now asserts that
    // nothing references it. What still holds from round 3 is the flex chain
    // below — an unbounded body overflows its scene regardless of insets.
    expect(edges).not.toMatch(/tabListClearance/);
  });

  it('bounds the rack body: the shell bounds it now', () => {
    // `styles.fill` was referenced but never defined, so the shell sized
    // to its content and the last rows rendered under the bar.
    //
    // Round 12: the screen renders through `Screen`, whose body is `flex: 1`
    // and whose trailing spacer clears the bottom inset — so the screen
    // declares neither, and the guarantee is the primitive's.
    expect(rack).toMatch(/<Screen keyboard/);
    expect(rack).not.toMatch(/styles\.fill/);
    // Round 13: the clearance is content padding now — the spacer that used to
    // draw it was a sibling `View` covering the last rows.
    expect(rack).not.toMatch(/bottomClearance/);
    const primitives = read('ui', 'primitives.tsx');
    expect(primitives).toMatch(/body: \{flex: 1\}/);
    expect(primitives).toMatch(/scrollUnderClearance\(edges\.bottomInset, tabRoot\)/);
    expect(primitives).not.toMatch(/height: bottomClearance/);
  });

  it('pads the other detail bodies with the safe inset, and no bar height', () => {
    for (const f of [
      ['screens', 'sheet', 'SheetDetailScreen.tsx'],
      ['screens', 'UsersScreen.tsx'],
    ] as const) {
      const src = read(...f);
      expect(src).toMatch(/bottomClearance\(edges\.bottomInset, 24\)/);
      expect(src).not.toMatch(/tabListClearance/);
    }
    // Round 12: Settings renders through `Screen`, which clears the bottom
    // inset itself — so the screen declares neither. Round 13 changed HOW the
    // shell clears it (content padding, not a drawn spacer), but not that it
    // does: a root-stack screen adds `bottomInset + 16`.
    const settings = read('screens', 'SettingsScreen.tsx');
    expect(settings).not.toMatch(/bottomClearance/);
    expect(settings).not.toMatch(/tabListClearance/);
    expect(read('ui', 'primitives.tsx')).toMatch(
      /scrollUnderClearance\(edges\.bottomInset, tabRoot\)/,
    );
  });
});

describe('round 3 #5 — edge swipe only, never full-screen', () => {
  const nav = read('platform', 'navigation.ts');

  it('leaves fullScreenGestureEnabled off on every stack', () => {
    expect(nav).toMatch(/fullScreenGestureEnabled: false,/);
    expect(nav).not.toMatch(/fullScreenGestureEnabled: Platform\.OS/);
  });
});

describe('round 3 #6 — every header goes through AppHeader', () => {
  const detail = read('screens', 'sheet', 'SheetDetailScreen.tsx');
  const settings = read('screens', 'SettingsScreen.tsx');
  const users = read('screens', 'UsersScreen.tsx');

  it('routes the sheet headers through the inverted variant', () => {
    expect(detail).toMatch(/<AppHeader\s*\n\s*variant="inverted"/);
    expect(detail).not.toMatch(/<InvertedHeader/);
  });

  it('routes Settings through the child variant', () => {
    expect(settings).toMatch(/<AppHeader\s*\n\s*variant="child"/);
  });

  it('keeps Users on AppHeader with its search and role chips', () => {
    expect(users).toMatch(/<AppHeader/);
    expect(users).toMatch(/variant="child"/);
    expect(users).toMatch(/<ChipRow/);
  });

  it('leaves no bare InvertedHeader on a product screen', () => {
    const offenders: string[] = [];
    const walk = (dir: string): void => {
      for (const e of fs.readdirSync(dir, {withFileTypes: true})) {
        const p = path.join(dir, e.name);
        if (e.isDirectory()) {
          if (e.name !== '__tests__') walk(p);
        } else if (e.name.endsWith('.tsx') && !e.name.endsWith('.test.tsx')) {
          const src = fs.readFileSync(p, 'utf8');
          if (/<InvertedHeader/.test(src) && !/dev\/gallery/.test(p)) {
            offenders.push(path.relative(SRC, p));
          }
        }
      }
    };
    walk(path.join(SRC, 'screens'));
    expect(offenders).toEqual([]);
  });
});

describe('round 3 #7 — Find keeps one mounted search field', () => {
  const find = read('screens', 'FindStockScreen.tsx');

  it('renders header, search and body in a single layout', () => {
    expect(find).toMatch(/ONE layout for every query state/);
    expect(find).toMatch(/\{head\}\s*\n\s*\{!q \? \(/);
  });

  it('memoises the search element', () => {
    expect(find).toMatch(/const search = useMemo\(/);
  });
});

describe('round 3 #8 — Find lists the catalog on an empty query', () => {
  const find = read('screens', 'FindStockScreen.tsx');

  it('shows catalog rows when nothing is typed', () => {
    expect(find).toMatch(/\{!q \? \(\s*\n\s*startBody/);
    expect(find).toMatch(/onPress=\{\(\) => setQuery\(sku\.barcode\)\}/);
  });

  it('reserves the Start empty state for an empty catalog', () => {
    expect(find).toMatch(/catalog\.length === 0 \? \(\s*\n\s*<EmptyState/);
    expect(find).toMatch(/title=\{s\.findStartTitle\}/);
  });
});

describe('round 3 #9 — the board categorises terminal sheets', () => {
  const sheets = read('screens', 'SheetsScreen.tsx');

  it('renders Done and Cancelled sections', () => {
    expect(sheets).toMatch(/\{title: s\.done, rows: done\},/);
    expect(sheets).toMatch(/\{title: s\.cancelled, rows: cancelled\},/);
    expect(sheets).toMatch(/sh\.status === 'cancelled'/);
  });

  it('keeps Done-today separate from older Done', () => {
    expect(sheets).toMatch(/\{title: s\.doneToday, rows: doneToday\},/);
    expect(sheets).toMatch(/\.day !== today/);
  });
});

describe('round 3 #10 — role chips filter Users', () => {
  const users = read('screens', 'UsersScreen.tsx');

  it('wires the chip selection into the sections', () => {
    expect(users).toMatch(/onSelect=\{v => setGroup\(v as Group\)\}/);
    expect(users).toMatch(/group === 'all' \|\| g\.key === group/);
    expect(users).toMatch(/\[rows, group\],\s*\n\s*\);/);
  });
});

describe('round 3 #11 — the stock overflow opens a menu', () => {
  const body = read('screens', 'stock', 'StockBody.tsx');

  it('opens a BottomSheet with keep and cancel-draft', () => {
    expect(body).toMatch(/<BottomSheet\s*\n\s*visible=\{menuOpen\}/);
    expect(body).toMatch(/label=\{s\.keepDraft\}/);
    expect(body).toMatch(/label=\{s\.cancelDraft\}/);
    // No source switch any more: the camera is the only source.
    expect(body).not.toMatch(/switchLabel|setPreference|useCamera/);
  });

  it('no longer no-ops on the header action', () => {
    expect(body).not.toMatch(/onMore/);
  });
});

describe('round 3 #12 — one list-card anatomy, no double padding', () => {
  const picker = read('ui', 'scan', 'CatalogPicker.tsx');
  const contents = read('screens', 'racks', 'RackParts.tsx');
  const recent = read('screens', 'home', 'parts.tsx');
  const sheetCard = read('screens', 'sheets', 'SheetCard.tsx');

  it('lays the catalog row inline in the Card, numeral trailing the text', () => {
    expect(picker).not.toMatch(/<Row/);
    expect(picker).toMatch(/<Numeral value=\{qty\} unit="units" \/>/);
    // The numeral is a two-line column (16/22 over 13/18). Nested in the title
    // line it made that line 40 tall and pushed the barcode to the bottom of
    // it, so the name and its subheading sat ~19 apart while the number and
    // `units` sat 5. It is the trailing element now — one padding layer, and
    // the heading/subheading gap is the 4 the numeral's own two lines keep.
    expect(picker).not.toMatch(/titleLine/);
    expect(picker).toMatch(/text: \{flex: 1, minWidth: 0, gap: space\.x1\}/);
  });

  it('uses the 48 package frame for a missing photo', () => {
    expect(picker).toMatch(/<PhotoFrame size=\{48\} \/>/);
    expect(picker).toMatch(/sku\.imagePath \? <SkuPhoto/);
  });

  it('keeps the rack count on the title line, not a row of its own', () => {
    expect(contents).toMatch(/titleLine/);
    expect(contents).not.toMatch(/styles\.stack/);
  });

  it('puts the Home and Sheets numerals on the title line', () => {
    expect(recent).toMatch(/styles\.recentRow/);
    // The boards were told to put the subhead DOWN from the heading and the
    // count and tags UP against the card's right edge, so the numeral's line is
    // now `main`, the left column. #12's claim is unchanged — the numeral is the
    // FIRST thing in the column, not a row of its own above it — and this is the
    // assertion for it.
    const left = sheetCard.slice(
      sheetCard.indexOf('<View style={styles.main}>'),
      sheetCard.indexOf('<View style={styles.side}>'),
    );
    expect(left).toMatch(/<T v="h3" numberOfLines=\{1\}>\s*\{number\}/);
  });
});

describe('round 3 #13 — history row anatomy', () => {
  const cards = read('screens', 'inventory', 'ItemCards.tsx');

  it('gives the title two lines and trails numeral plus unit only', () => {
    expect(cards).toMatch(/<T v="h3" numberOfLines=\{2\}>/);
    expect(cards).toMatch(/styles\.metaRow/);
    expect(cards).toMatch(/\{s\.units\}/);
  });

  it('moves the rack tag into the meta line, out of the trail', () => {
    const moveRow = cards.slice(
      cards.indexOf('export const MoveRowCard'),
      cards.indexOf('export const ArrivingCard'),
    );
    // The right column is `side` now — the two-column shape — and the rack tag
    // is still not in it. Slicing from `styles.trail` would have quietly passed
    // on an index of -1, which tests nothing at all.
    const trail = moveRow.slice(moveRow.indexOf('styles.side'));
    expect(moveRow).toMatch(/<RackTag code=\{rack\} picker=\{false\} \/>/);
    expect(trail).not.toMatch(/RackTag/);
  });

  it('never renders the picker-size rack tag on a staff row', () => {
    // Staff call sites pass picker={false} or nothing (staff default);
    // `picker` (bare truthy) appears only on picker screens and specimens.
    const staffHits = (cards.match(/<RackTag[^>]*picker[^>]*\/>/g) || []).filter(
      h => !/picker=\{false\}/.test(h),
    );
    expect(staffHits).toEqual([]);
  });
});

describe('round 3 #14 — the camera row is a status, not a toggle', () => {
  const settings = read('screens', 'SettingsScreen.tsx');

  it('shows the ON tag and opens system Settings', () => {
    // Round 10 parity re-measured `6 — Settings` off the DOM: the row draws
    // `Camera` with the ON tag alone (no caption). The camera is the only
    // source, so there is no OFF state driven by a preference any more.
    expect(settings).toMatch(/on: 'ON',/);
    expect(settings).toMatch(/text=\{s\.on\}/);
    expect(settings).toMatch(/onPress=\{\(\) => void Linking\.openSettings\(\)\}/);
  });
});
