import fs from 'fs';
import path from 'path';

/**
 * STEP 10 — WHERE THE WIDE ARRANGEMENTS ARE MOUNTED.
 *
 * `responsive.test.ts` pins the numbers; this file pins the call sites, because
 * a correct breakpoint that nothing reads is not a layout. The rule the frames
 * imply is one sentence long:
 *
 *   Each wide arrangement is mounted BEHIND its own predicate, so the phone
 *   arrangement is the same code path it always was, and no frame that does
 *   not exist in the export is invented.
 *
 * The three arrangements and the frames that justify each:
 *
 *   isTablet      a centred 640 column. `7 — Home, tablet`, `22 — Sheets,
 *                 tablet`, `8 — Racks, tablet`, `29 — My work, tablet`,
 *                 `31 — Count, tablet`.
 *   isTwoPane     rail + panes. `7 — Home, tablet` (1280) and
 *                 `22 — Sheets two-pane`.
 *   isWideLandscape  rail + two columns + the compact picker cards.
 *                 `7 — Home, landscape`, `22 — Sheets, landscape`,
 *                 `8 — Racks, landscape`, `29 — My work, landscape`,
 *                 `30 — Scan rack, landscape`.
 *
 * Reading source is not a shortcut: `primitives.tsx` imports
 * `lucide-react-native`, whose untranspiled `.mjs` jest cannot parse, so none
 * of these components can be rendered here. `narrow320.test.ts` covers the
 * three that can be, at a mocked 320 window.
 */

const ROOT = path.join(__dirname, '..', '..');

const read = (...p: string[]): string =>
  fs.readFileSync(path.join(ROOT, ...p), 'utf8');

const home = read('screens', 'HomeScreen.tsx');
const sheets = read('screens', 'SheetsScreen.tsx');
const racks = read('screens', 'RacksScreen.tsx');
const stock = read('screens', 'StockScreen.tsx');
const pickerHome = read('screens', 'PickerHomeScreen.tsx');
const pickerHomeWide = read('screens', 'picker', 'PickerHomeWide.tsx');
const pickerBody = read('screens', 'picker', 'PickerBody.tsx');
const rackStep = read('screens', 'picker', 'RackStep.tsx');
const primitives = read('ui', 'primitives.tsx');
const rail = read('ui', 'rail.tsx');
const sheetDetail = read('screens', 'sheet', 'SheetDetailScreen.tsx');
const sheetActions = read('screens', 'sheet', 'useSheetActions.ts');
const sheetsList = read('screens', 'sheets', 'SheetsListBody.tsx');
const responsive = read('ui', 'responsive.ts');
const tabbar = read('platform', 'tabbar.tsx');

describe('isTablet — the centred 640 column', () => {
  it('is applied by Screen itself, so every screen that uses it gets it', () => {
    // `Screen` is the shell the flows and the picker use; the header row, the
    // toolbar and the scrolling body each carry the column, which is what puts
    // the title at 100 and the cards at 80, as the frames do.
    expect(primitives).toMatch(/contentColumnStyle\(contentMax\)/);
    expect(primitives).toMatch(
      /contentColumnStyle\(contentMax\),\s*\{paddingHorizontal: gutter\}/,
    );
    expect(primitives).toMatch(
      /const inset = contentMax \? Math\.max\(0, \(width - contentMax\) \/ 2\) : 0;/,
    );
  });

  it('is applied by every screen through Screen alone', () => {
    // Round 12: no screen asks for the column itself any more — Racks, Sheets
    // and Stock all render through `Screen`, which applies it to the header
    // row, the toolbar and the body. A screen that reaches for
    // `contentColumnStyle` again would be re-implementing the shell.
    for (const src of [racks, sheets, stock]) {
      expect(src).not.toMatch(/contentColumnStyle/);
      expect(src).toMatch(/<Screen[\s<]/);
    }
  });

  it('leaves the two-pane and landscape bodies alone', () => {
    // Neither frame has a centred column: the 1280 frames drop the outer
    // gutter entirely and the 800 × 360 frames run to the pane edges.
    expect(responsive).toMatch(
      /isTablet && !isTwoPane && !isWideLandscape \? CONTENT_MAX : undefined/,
    );
  });
});

describe('isTwoPane — the rail and the panes', () => {
  it('mounts the rail through RailShell, and only behind showRail', () => {
    // Round 12: Home's shell is a `Screen`, and the rail wraps that shell the
    // same way the other two do (`showRail ? <RailShell>{shell}</RailShell>`).
    expect(home).toMatch(
      /return showRail \? <RailShell \{\.\.\.rail\}>\{shell\}<\/RailShell> : shell;/,
    );
    // The panes' own 24/two-pane side padding is now the shell's gutter, so
    // the per-screen `panePadding` literal is gone.
    expect(home).not.toMatch(/const panePadding = showRail \?/);
    expect(sheets).toMatch(/\{showRail \? <RailShell \{\.\.\.rail\}>\{board\}<\/RailShell> : board\}/);
    expect(stock).toMatch(/return showRail \? <RailShell \{\.\.\.rail\}>\{shell\}<\/RailShell> : shell;/);
  });

  it('splits Sheets into the measured 420 list pane and the detail pane', () => {
    expect(sheets).toMatch(/if \(isTwoPane\) \{/);
    expect(sheets).toMatch(/<RailSplit\b/);
    expect(sheets).toMatch(/list=\{board\}/);
    expect(sheets).toMatch(/<SheetDetailPane sheet=\{selected\} onBack=\{\(\) => go\('Sheets'\)\} \/>/);
  });

  it('reuses one detail body for both hosts, so the panes cannot drift', () => {
    expect(sheetDetail).toMatch(/export const SheetDetailPane = \(\{/);
    expect(sheetDetail).toMatch(
      /<SheetDetailPane sheet=\{sheet\} onBack=\{props\.navigation\.goBack\} \/>/,
    );
    // The back target is a prop, so the two-pane chevron cannot pop a route
    // that was never pushed.
    expect(sheetDetail).toMatch(/onBack=\{onBack\}/);
  });

  it('navigates the rail with useGo and nowhere else', () => {
    expect(rail).toMatch(/export const useRailNav = \(/);
    expect(rail).toMatch(/const go = useGo\(\);/);
    for (const target of ["go('Home')", "go('Sheets')", "go('Inbox')", "go('Stock')", "go('More')"]) {
      expect(rail).toContain(target);
    }
    // The active item is inert, exactly as the tab bar's is.
    expect(rail).toMatch(/if \(key === active\) \{\s*return;/);
  });

  it('picks the sheet a two-pane row tap selects rather than pushes', () => {
    expect(sheets).toMatch(
      /const openSheet = \(sh: Sheet\) => \(\) => \{[\s\S]*?if \(isTwoPane\) \{\s*setPicked\(sh\.id\);\s*return;\s*\}\s*go\('SheetDetail', \{id: sh\.id\}\);/,
    );
  });

  it('measures the rail itself, not two sizes of one component', () => {
    // 97 with a brand disc and a dot on the two-pane frames; 81 with neither in
    // landscape. The frame draws two different rails, so they are two props.
    expect(rail).toMatch(/brand=\{isTwoPane\}/);
    expect(rail).toMatch(/dot=\{isTwoPane\}/);
    expect(responsive).toMatch(/RAIL_TWO_PANE = 97/);
    expect(responsive).toMatch(/RAIL_LANDSCAPE = 81/);
    expect(rail).toMatch(/paddingTop: isTwoPane \? 24 : 0/);
    expect(rail).toMatch(/justifyContent: isTwoPane \? 'flex-start' : 'center'/);
  });
});

describe('isWideLandscape — the 800 × 360 frames', () => {
  it('collapses the root header to one 64-tall row', () => {
    expect(primitives).toMatch(/const oneRow = isWideLandscape;/);
    expect(primitives).toMatch(/headerOneRow: \{paddingTop: 0, paddingBottom: 0, gap: space\.x3\}/);
    expect(primitives).toMatch(/headerRowOneRow: \{minHeight: 48, paddingBottom: 0\}/);
    // The caption and the live word move beside the title, in that order.
    //
    // Round 13: the one-row arrangement became its own branch of the header (it
    // was already a conditional inline caption), so the assertion is on the
    // branch rather than on an inline `oneRow &&` guard — and the stacked column
    // with its 4 px gap applies only to the other branch.
    expect(primitives).toMatch(/\{oneRow \? \([\s\S]*?styles\.headerRowOneRow[\s\S]*?\) : \(/);
    expect(primitives).toMatch(/styles\.headerRowTop/);
    expect(primitives).toMatch(/styles\.headerColumn/);
    expect(primitives).toMatch(/headerRowOneRow: \{minHeight: 48, paddingBottom: 0\}/);
  });

  it('flows list cards two-up and one-up everywhere else', () => {
    expect(rail).toMatch(/export const CardFlow: React\.FC/);
    expect(rail).toMatch(/if \(!isWideLandscape\) \{\s*return <View style=\{styles\.cardFlow\}>\{children\}<\/View>;/);
    expect(rail).toMatch(/cardFlowCell: \{flexBasis: '47%', flexGrow: 1, maxWidth: '50%'\}/);
    expect(sheetsList).toMatch(/<CardFlow>/);
    expect(racks).toMatch(/<CardFlow>/);
  });

  it('gives the Racks list a landscape branch and leaves the SectionList alone', () => {
    // The virtualised list stays for every other width: a `SectionList` cannot
    // wrap a section's rows into columns.
    expect(racks).toMatch(/if \(isWideLandscape\) \{/);
    expect(racks).toMatch(/<SectionList<Rack>/);
    expect(racks.indexOf('if (isWideLandscape)')).toBeLessThan(
      racks.indexOf('<SectionList<Rack>'),
    );
  });

  it('draws the picker cards as the frame does, from its own file', () => {
    // `29 — My work, landscape`: the sheet card loses its lines line, its clock
    // and its report button; the Later rows lose the photo and the picker pill.
    expect(pickerHome).toMatch(/const wideRows: WideRow\[\] = rest\.map/);
    expect(pickerHome).toMatch(/<WideSheetCard/);
    expect(pickerHome).toMatch(
      /\{wideRows\.map\(row => \(\s*<WideLineRow key=\{row\.line\.id\} row=\{row\} \/>\s*\)/,
    );
    expect(pickerHomeWide).toMatch(/<Progress value=\{progress\} \/>/);
    expect(pickerHomeWide).toMatch(/<RackTag code=\{row\.line\.rackCode\} level=\{row\.level\} word=\{row\.word\} \/>/);
    // The 60-high CTA replaces the bottom bar at this width.
    expect(pickerHome).toMatch(/<WideCta/);
    expect(pickerHome).toMatch(/first && !isWideLandscape \? \(\s*<BottomBar>/);
  });

  it('splits the line screen into a finder column and a context column', () => {
    expect(pickerBody).toMatch(/const \{isWideLandscape, paneGap\} = useLayout\(\);/);
    expect(pickerBody).toMatch(/<View style=\{styles\.paneStep\}>\{step\}<\/View>/);
    expect(pickerBody).toMatch(/paneStep: \{flex: 1\.1, minWidth: 0, gap: space\.x3\}/);
  });

  it('takes the finder plate geometry from useLayout, not from a literal', () => {
    // 272 tall with a 200 x 80 reticle in landscape, 200 and 216 x 132 on the
    // phone — both measured in `30 — Scan rack` and its landscape frame.
    expect(rackStep).toMatch(/const \{finder\} = useLayout\(\);/);
    expect(rackStep).toMatch(/height: finder\.height/);
    expect(rackStep).toMatch(/width: finder\.reticleWidth, height: finder\.reticleHeight/);
    expect(rackStep).toMatch(/const arm = \{width: finder\.corner, height: finder\.corner\};/);
    expect(rackStep).not.toMatch(/finder: \{\s*height: 200,/);
  });
});

describe('nothing about the phone arrangement changed', () => {
  it('keeps the same store actions on the sheet detail', () => {
    // The pane refactor took `navigation` out of the actions hook in favour of
    // `go`, which resolves the owning tab — the same target, one hop fewer.
    expect(sheetActions).toMatch(/go: Go,/);
    expect(sheetActions).toMatch(/go\(sheet\.type === 'in' \? 'StockIn' : 'StockOut', \{/);
    expect(sheetActions).not.toMatch(/navigation\.navigate/);
  });

  it('leaves the phone Sheets row a push, and the phone route param alone', () => {
    expect(sheets).toMatch(/chipForParam\(route\.params\?\.filter\)/);
    expect(sheets).toMatch(/go\('SheetDetail', \{id: sh\.id\}\);/);
  });

  it('draws the bottom bar from the navigator, not from the layout', () => {
    // The rail is per-screen; the tab bar is still the navigator's. Nothing in
    // this step may have replaced one with the other.
    // The navigator still owns the bottom bar; the rail is a per-screen thing
    // drawn beside the wide arrangements, and it never borrows the bar's
    // metrics module.
    expect(tabbar).toMatch(/from '\.\/tabMetrics'/);
    expect(rail).not.toMatch(/tabBarHeight|tabStyles|tabMetrics/);
  });
});
