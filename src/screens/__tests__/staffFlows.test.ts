import fs from 'fs';
import path from 'path';

/**
 * STEP 7 — HOME / SHEETS / SHEET DETAIL, PINNED FROM THE PIXELS.
 *
 * `design/pages/05-staff-sheets-stock.html` frames 7, 22 and 23 define these
 * three screens. None can be rendered in jest (store, theme, icon set), so —
 * like `homeActions` before it — the structure is read from source. What
 * matters here is what source can show: which states a screen can draw, the
 * gating around them, and that the copy in each screen's own strings map.
 */

const read = (f: string): string =>
  fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

const home = read('HomeScreen.tsx');
const homeData = read('home/data.ts');
const homeStrings = read('home/strings.ts');
const sheets = read('SheetsScreen.tsx');
const sheetsCard = read('sheets/SheetCard.tsx');
// Step 10 split the list half of the board into its own file.
const sheetsList = read('sheets/SheetsListBody.tsx');
const detail = read('sheet/SheetDetailScreen.tsx');
const actions = read('sheet/SheetActions.tsx');
const selectors = fs.readFileSync(
  path.join(__dirname, '..', '..', 'store', 'selectors.ts'),
  'utf8',
);

/** Strip comments so the prose that explains a rule cannot satisfy one. */
const code = (src: string): string =>
  src
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1');

describe('Home — the frames, in frame order', () => {
  it('leads with the two 88 px Tiles, not the old pills', () => {
    // `7 — Manager` draws two white 88 px cards with tinted icon discs. The
    // two black STOCK IN / STOCK OUT pills are gone from the screen.
    expect(home).toMatch(/<HomeTiles/);
    expect(code(home)).not.toMatch(/PrimaryButton/);
    expect(code(home)).not.toMatch(/label="STOCK IN"/);
  });

  it('passes In blue and Out red to the Tiles', () => {
    expect(read('home/parts.tsx')).toMatch(/icon="arrow-down-to-line"[\s\S]*?tone="blue"/);
    expect(read('home/parts.tsx')).toMatch(/icon="arrow-up-from-line"[\s\S]*?tone="red"/);
  });

  it('hides needs-attention when every count is zero', () => {
    // The card itself renders null with no rows, and the whole zone is
    // gated on the same list — two guards, because one is easy to forget.
    // Step 10 moved the zone into a named block so the two-column
    // arrangement can place it; the guard is the same condition.
    expect(code(home)).toMatch(/const attentionBlock = attention\.length > 0 \? \(/);
    expect(read('home/parts.tsx')).toMatch(
      /if \(rows\.length === 0\) \{\s*return null;/,
    );
    expect(homeData).toMatch(/if \(issues\.length > 0\)/);
    expect(homeData).toMatch(/if \(reqs\.length > 0\)/);
    expect(homeData).toMatch(/if \(desk\.length > 0\)/);
    expect(homeData).toMatch(/if \(unassigned\.length > 0\)/);
  });

  it('reads Today from the store, never abbreviated', () => {
    expect(home).toMatch(/label=\{s\.racks\}/);
    expect(home).toMatch(/label=\{s\.onHand\}/);
    expect(home).toMatch(/label=\{s\.moved\}/);
    // Every value goes through toLocaleString('en-IN').
    expect(code(home).match(/toLocaleString\('en-IN'\)/g)?.length).toBeGreaterThanOrEqual(3);
  });

  it('has no copy outside its strings map', () => {
    expect(homeStrings).toMatch(/export const homeStrings = \{/);
    expect(code(home)).not.toMatch(/'Needs attention'|'Today'|'Stock In'|'No racks yet'/);
  });

  it('keeps the empty godown state permission-gated', () => {
    expect(home).toMatch(/app\.can\('create_rack'\)[\s\S]*?go\('CreateRack'\)/);
    expect(home).toMatch(/noRacks \? \(/);
  });
});

describe('Sheets board — grouped by status', () => {
  it('groups the board under the frame sections', () => {
    // `22 — All` reads Drafts, Needs picker, In progress, At desk, Done today.
    expect(sheets).toMatch(/title: s\.drafts/);
    expect(sheets).toMatch(/title: s\.needsPicker/);
    expect(sheets).toMatch(/title: s\.inProgress/);
    expect(sheets).toMatch(/title: s\.desk/);
    expect(sheets).toMatch(/title: s\.doneToday/);
  });

  it('drops empty groups, so no bare SectionHeader is drawn', () => {
    expect(sheets).toMatch(/\.filter\(sec => sec\.rows\.length > 0\)/);
  });

  it('carries a count beside every group title', () => {
    expect(sheetsList).toMatch(/<SectionHeader title=\{sec\.title\} meta=\{`\$\{sec\.rows\.length\}`\}/);
  });

  it('still honours the filter route param from Home', () => {
    expect(sheets).toMatch(/chipForParam\(route\.params\?\.filter\)/);
  });

  it('draws direction and status tags, plus PROBLEM and STALE', () => {
    expect(sheetsCard).toMatch(/sheet === 'out' \? 'OUT' : 'IN'/);
    expect(sheetsCard).toMatch(/statusWord\(status\)/);
    expect(sheetsCard).toMatch(/s\.problemTag/);
    expect(sheetsCard).toMatch(/s\.staleTag/);
  });
});

describe('Sheet detail — the status table drives the bar', () => {
  it('renders exactly one primary, as the selector table names it', () => {
    expect(actions).toMatch(/actions\.find\(a => a\.primary\)/);
    // Secondaries are white, cancel is the destructive white pill.
    expect(actions).toMatch(/variant=\{a\.key === 'cancel' \? 'destructive' : 'outline'\}/);
    expect(code(actions)).not.toMatch(/tone="accent"/);
  });

  it('keeps the selector table untouched', () => {
    // The table decides which action is primary per status; the screen only
    // renders it. A change here is a behaviour change, not a layout one.
    for (const key of ['continue', 'assign', 'reassign', 'takeBack', 'cancel', 'received']) {
      expect(selectors).toContain(`{key: '${key}'`);
    }
    expect(selectors).toMatch(/case 'picked':[\s\S]*received/);
    expect(detail).toMatch(/sheetActions\(sheet, app\.me, app\.can\)/);
  });

  it('draws the header as one inverted block, not an identity card', () => {
    // Round 3 #6: through AppHeader, which owns the top inset once — a bare
    // InvertedHeader defaulted the inset to 0 and submerged under the bar.
    expect(detail).toMatch(/<AppHeader\s*\n\s*variant="inverted"/);
    expect(detail).not.toMatch(/<InvertedHeader/);
    expect(code(detail)).not.toMatch(/<SheetHeader/);
    // The frames have no Lines / Done / Units stat row on this screen.
    expect(code(detail)).not.toMatch(/label="Lines"[\s\S]{0,40}Stat/);
  });

  it('draws the lines and the timeline as their own cards', () => {
    expect(detail).toMatch(/<SectionHeader title=\{s\.lines\} meta=/);
    expect(detail).toMatch(/<SectionHeader title=\{s\.timeline\}/);
    expect(read('sheet/SheetLines.tsx')).toMatch(/<Card gapless>/);
    expect(read('sheet/SheetTimeline.tsx')).toMatch(/<Card gapless>/);
  });

  it('shows the blocked-cancel banner from the selector caption', () => {
    expect(detail).toMatch(/blocked \? <SheetBlockedBanner caption=\{blocked\.caption \?\? ''\}/);
    expect(actions).toMatch(/icon="lock"/);
  });

  it('asks for a cancel reason in a sheet, as `23 — Cancel asks reason` draws', () => {
    expect(read('sheet/SheetSheets.tsx')).toMatch(/label=\{s\.reason\}/);
    expect(read('sheet/SheetSheets.tsx')).toMatch(/helper=\{s\.required\}/);
    expect(read('sheet/SheetSheets.tsx')).toMatch(/label=\{s\.keep\}/);
    expect(read('sheet/SheetSheets.tsx')).toMatch(/label=\{s\.cancelSheet\}/);
  });

  it('greys the busy pickers and shows the sheet they are on', () => {
    const sheetSheets = read('sheet/SheetSheets.tsx');
    expect(sheetSheets).toMatch(/rowBusy/);
    expect(sheetSheets).toMatch(/s\.busyTag/);
    expect(sheetSheets).toMatch(/\{onSheet\}/);
  });
});