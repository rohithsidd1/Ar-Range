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

describe('round 3 #2 — the sheet is a Modal with a held detent', () => {
  const sheet = read('platform', 'sheet.tsx');
  const math = read('platform', 'sheetMath.ts');

  it('renders in an RN Modal above the tab bar, transparent and translucent', () => {
    expect(sheet).toMatch(/<Modal/);
    expect(sheet).toMatch(/transparent/);
    expect(sheet).toMatch(/statusBarTranslucent/);
    expect(sheet).toMatch(/onRequestClose=\{onClose\}/);
  });

  it('holds at the half detent until content measures', () => {
    expect(sheet).toMatch(/const \[measured, setMeasured\] = useState\(false\);/);
    expect(sheet).toMatch(/detentHeight\('half', windowHeight\)/);
    expect(sheet).toMatch(/const target = measured \? measuredTarget : detentHeight\('half'/);
  });

  it('clamps every settled height to the 240 minimum', () => {
    expect(math).toMatch(/export const SHEET_MIN_HEIGHT = 240;/);
    expect(math).toMatch(/export const clampSheetHeight/);
    expect(sheet).toMatch(/clampSheetHeight\(/);
    expect(sheet).toMatch(/minHeight: clampSheetHeight\(/);
  });

  it('respects the bottom inset', () => {
    expect(sheet).toMatch(/paddingBottom: Math\.max\(edges\.bottomInset, space\.x4\)/);
  });
});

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
    expect(chrome).toMatch(/height: box === 'bare' \? slots\.finderStaffBare : slots\.finderStaff,/);
  });
});

describe('round 3 #4 — scroll bodies clear the tab bar', () => {
  const edges = read('platform', 'edges.ts');
  const rack = read('screens', 'RackDetailScreen.tsx');

  it('clears the bar plus the inset through one helper', () => {
    expect(edges).toMatch(/export const tabListClearance/);
    expect(edges).toMatch(/Math\.max\(space\.x6, tabBarHeight\(bottomInset\)\)/);
  });

  it('bounds the rack body: the shell style exists and is flex: 1', () => {
    // `styles.fill` was referenced but never defined, so the shell sized
    // to its content and the last rows rendered under the bar.
    expect(rack).toMatch(/fill: \{flex: 1\},/);
    expect(rack).toMatch(/tabListClearance\(edges\.bottomInset\)/);
  });

  it('pads the other tab-visible bodies through the same helper', () => {
    for (const f of [
      ['screens', 'sheet', 'SheetDetailScreen.tsx'],
      ['screens', 'UsersScreen.tsx'],
      ['screens', 'SettingsScreen.tsx'],
    ] as const) {
      expect(read(...f)).toMatch(/tabListClearance\(edges\.bottomInset\)/);
    }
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

  it('opens a BottomSheet with keep, switch-source and cancel-draft', () => {
    expect(body).toMatch(/<BottomSheet\s*\n\s*visible=\{menuOpen\}/);
    expect(body).toMatch(/label=\{s\.keepDraft\}/);
    expect(body).toMatch(/label=\{switchLabel\}/);
    expect(body).toMatch(/label=\{s\.cancelDraft\}/);
    expect(body).toMatch(/scan\.setPreference\(scan\.useCamera \? 'hardware' : 'camera'\)/);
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

  it('lays the catalog row inline in the Card, numeral on the title line', () => {
    expect(picker).not.toMatch(/<Row/);
    expect(picker).toMatch(/titleLine/);
    expect(picker).toMatch(/<Numeral value=\{qty\} unit="units" \/>/);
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
    expect(sheetCard).toMatch(/styles\.titleLine/);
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
    const trail = moveRow.slice(moveRow.indexOf('styles.trail'));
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

  it('shows Allowed and opens system Settings', () => {
    expect(settings).toMatch(/allowed: 'Allowed',/);
    expect(settings).toMatch(/text=\{scan\.useCamera \? s\.allowed : s\.off\}/);
    expect(settings).toMatch(/onPress=\{\(\) => void Linking\.openSettings\(\)\}/);
    expect(settings).toMatch(/sub=\{scan\.useCamera \? s\.allowed : s\.cameraOff\}/);
  });
});
