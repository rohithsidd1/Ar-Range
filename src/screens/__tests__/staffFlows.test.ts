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

import {slots} from '../../theme/tokens';

const home = read('HomeScreen.tsx');
const homeData = read('home/data.ts');
const homeStrings = read('home/strings.ts');
const sheets = read('SheetsScreen.tsx');
const sheetsCard = read('sheets/SheetCard.tsx');
const primitives = fs.readFileSync(
  path.join(__dirname, '..', '..', 'ui', 'primitives.tsx'),
  'utf8',
);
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

  it('carries a count beside every group title, on the title line', () => {
    // `row`, because `22 — All` draws it that way: the title at x 21 and its
    // count at x 385 of the SAME line, flush with the cards' own edges. Stacked,
    // the count fell under the title at the left and read as a separate word.
    expect(sheetsList).toMatch(
      /<SectionHeader row title=\{sec\.title\} meta=\{`\$\{sec\.rows\.length\}`\}/,
    );
    // NO gutter of its own, anywhere in the body. The shell's non-scroll branch
    // already pads the body box by the gutter — the same one the toolbar pads
    // itself with. The list added a second on its content container and a third
    // on every section, so the cards sat 40 in while the search field and the
    // chip row sat 20 in: one screen, two columns. `22 — All` puts the card
    // border at x 20 and its text at 38.
    expect(sheetsList).not.toMatch(/paddingHorizontal: gutter/);
    // The clearance is the scroll's, or the shell's wrapper shortens the
    // viewport and leaves a band of dead surface above the tab bar.
    expect(sheetsList).toMatch(/paddingBottom: clearance/);
  });

  it('opens the free-pickers section with its own top padding', () => {
    // The strip used to inherit the toolbar's 12 and nothing else — a padding
    // that belonged to the toolbar and happened to be all it had. It is a
    // section, and the groups under it all open with the row heading's 14.
    expect(sheetsList).toMatch(/pickerSection: \{paddingTop: space\.x4\}/);
    expect(sheetsList).toMatch(/<View style=\{styles\.pickerSection\}>\s*<FreePickersCard/);
  });

  it('leaves a gap under a row heading, as the frame draws it', () => {
    // `22 — All`: the title's line ends at 349, the next card's border is at
    // 364.5. Every `row` heading is a list heading, so the space belongs to the
    // primitive rather than to the one board that was drawn badly.
    expect(primitives).toMatch(/sectionHeaderRow: \{[\s\S]*?paddingBottom: space\.x4,/);
  });

  it('puts the sheet card in two columns, each stacked on its own edge', () => {
    // LEFT: the heading over its subhead. RIGHT: the unit count over the tags.
    // Not two horizontal pairs — a number and its caption are different things
    // and read down, while the count and the tags are both facts about the sheet
    // and belong on the card's right edge.
    expect(sheetsCard).toMatch(
      /cardRow: \{flexDirection: 'row'[^}]*alignItems: 'flex-start'[^}]*gap: space\.x3\}/,
    );
    expect(sheetsCard).toMatch(/main: \{flex: 1, minWidth: 0, gap: 4\}/);
    expect(sheetsCard).toMatch(
      /side: \{alignItems: 'flex-end'[^}]*flexShrink: 0[^}]*maxWidth: '60%'\}/,
    );
    // 4 between the heading and its subhead, as asked; 8 between the count and
    // the tags, which are 24-tall pills and would touch at 4.
    expect(sheetsCard).not.toMatch(/headLine|metaLine|tagWrap|styles\.tags/);
  });

  it('draws the sheets tags as one strip, padded at its two outer edges', () => {
    // 10 inside every tag PLUS an 8 gap is air on both sides of every tag, and
    // one status read as four separate objects. The padding belongs to the row:
    // the first tag's left, the last tag's right, nothing between.
    expect(primitives).toMatch(/seamless\?: boolean;/);
    expect(primitives).toMatch(/const rowGap = seamless \? 0 : gap;/);
    expect(primitives).toMatch(/\{gap: rowGap\}/);
    // ...and the round caps belong to the two ENDS only, or a fully rounded tag
    // in the middle of a flush row scallops the edge it is part of.
    expect(primitives).toMatch(
      /paddingHorizontal:\s*\n?\s*\(first \? buttonMetrics\.tagPadding : 0\) \+ \(last \? buttonMetrics\.tagPadding : 0\)/,
    );
    expect(primitives).toMatch(/borderTopLeftRadius: first \? radius\.pill : 0/);
    expect(primitives).toMatch(/borderTopRightRadius: last \? radius\.pill : 0/);
    // A wrapped strip gives the strip up: each line takes both edges back.
    expect(primitives).toMatch(/if \(stacked\) \{\s*\n\s*return \{paddingHorizontal: buttonMetrics\.tagPadding\};/);
    expect(sheetsCard).toMatch(/<PillRow\s*\n\s*align="end"\s*\n\s*seamless/);
  });

  it('stacks a wrapped tag row to the right under a right-hand column', () => {
    // `PillRow` places a row that fits by its parent, and only forms an opinion
    // once it has wrapped — left-aligned pills under the right-hand column would
    // read as a mistake.
    expect(primitives).toMatch(/align\?: 'start' \| 'end';/);
    expect(primitives).toMatch(/tagRowStackedEnd: \{flexDirection: 'column'[^}]*'flex-end'/);
    expect(sheetsCard).toMatch(/<PillRow\s*\n\s*align="end"/);
  });

  it('stops the stock sub-tab lists from doubling the gutter or the top gap', () => {
    // Both were the same mistake twice over, on all four sub-tabs:
    //
    //  - `StockScreen`'s body box already carries the shell's 20, and every
    //    embedded child padded its own body on top of it, so Racks, Catalog and
    //    History had their rows at 40 while the sub-tab chips above them sat at
    //    20 — and Find, which is not a list, padded the wrapper instead.
    //  - The children's own `BodyTop` 16 stood under the host toolbar's 12,
    //    drawing a white band across the top of each list that looked like it
    //    was cutting the view in half.
    expect(primitives).toMatch(/flush=\{hasToolbar \|\| embedded\}/);
    expect(primitives).toMatch(/paddingHorizontal: embedded \? 0 : \(listPad\.horizontal \?\? gutter\)/);
    expect(primitives).toMatch(
      /list && contentPadding\s*\? null\s*: embedded\s*\? null\s*: \{paddingHorizontal: gutter\}/,
    );
  });

  it('spaces the three rows of every sub-tab card apart', () => {
    // Racks, Catalog, Find and History all draw the same anatomy: title, caption
    // on its own 18 row, then the tag row or gauge. Two of the three gaps were
    // 0 — the caption sat directly under the title while the tag row got 8 — and
    // that unevenness is what made the card read as one dense block.
    for (const f of ['racks/RackCards', 'inventory/ItemCards']) {
      const src = fs.readFileSync(path.join(__dirname, '..', f + '.tsx'), 'utf8');
      expect(src).toMatch(/main: \{flex: 1, minWidth: 0, gap: space\.x2\}/);
      // The gap replaces the tag row's own margin; both would be 16 below the
      // caption.
      expect(src).not.toMatch(/marginTop: slots\.tagGapAbove/);
    }
    // The gap is the one the tag row already had, so the rhythm is even: 8, 8.
    expect(slots.tagGapAbove).toBe(8);
  });

  it('balances the sub-tab cards into two columns, gauge left', () => {
    // What the card IS on the left, what it HOLDS on the right — the shape the
    // sheets card settled on. Before this the left column was three rows and the
    // right held one number, because `main` is `flex: 1` and so absorbs all the
    // slack while the trail is content-sized.
    for (const f of ['racks/RackCards', 'inventory/ItemCards']) {
      const src = fs.readFileSync(path.join(__dirname, '..', f + '.tsx'), 'utf8');
      // Right column: value on top, tags under it, both on the card's edge.
      expect(src).toMatch(/side: \{[\s\S]*?alignItems: 'flex-end'[\s\S]*?maxWidth: '60%'/);
      expect(src).toMatch(/tagRow: \{[\s\S]*?justifyContent: 'flex-end'/);
      // The gauge measures the whole rack, so it keeps the left column's width
      // rather than competing with the count for it.
      expect(src).toMatch(/gaugeRow: \{\s*\n\s*minHeight: slots\.tagRow/);
      // Top-aligned, so the count sits on the title's line instead of floating
      // against the middle of a three-row column.
      expect(src).toMatch(/row: \{\s*\n\s*flexDirection: 'row' as const,\s*\n\s*alignItems: 'flex-start'/);
    }
    // `rackPill` is `alignSelf: 'flex-start'`, so a bare RackTag in a
    // right-aligned column goes back to the left edge. It is wrapped.
    const items = fs.readFileSync(
      path.join(__dirname, '..', 'inventory', 'ItemCards.tsx'),
      'utf8',
    );
    expect(items).toMatch(
      /<View>\s*\n\s*<RackTag code=\{rack\} picker=\{false\} \/>\s*\n\s*<\/View>/,
    );
  });

  it('pins the rack level and the rack code to the card left edge', () => {
    // The gauge is the one thing that was lining up with nothing: `FillBar`
    // centres its own segments and word, which is right for a rack tile and
    // wrong in a row that stretches — `Low` sat in the middle of a 250 px column
    // while the code above it started at the card's padding.
    for (const f of ['racks/RackCards', 'inventory/ItemCards']) {
      const src = fs.readFileSync(path.join(__dirname, '..', f + '.tsx'), 'utf8');
      expect(src).toMatch(
        /gaugeRow: \{[\s\S]*?justifyContent: 'center' as const,\s*\n\s*alignItems: 'flex-start' as const/,
      );
    }
    // The rack code leads the History meta line, so the row starts at the card's
    // own left padding. It used to follow the caption, and `metaText` is
    // `flex: 1` — which pushed the code to the far end of the left column, where
    // it floated in the middle of the card.
    const items = fs.readFileSync(
      path.join(__dirname, '..', 'inventory', 'ItemCards.tsx'),
      'utf8',
    );
    const meta = items.slice(items.indexOf('styles.metaRow'));
    expect(meta).toMatch(/<RackTag code=\{rack\} picker=\{false\} \/> : null\}\s*\n\s*<T v="caption"/);
  });

  it('squares off the ink header and gives it light system-bar glyphs', () => {
    const primitives = fs.readFileSync(
      path.join(__dirname, '..', '..', 'ui', 'primitives.tsx'),
      'utf8',
    );
    // No bottom radius: the block is ink from edge to edge and runs under the
    // status bar, so rounded corners exposed the screen behind it and it read as
    // a card floating above the body rather than as the top of the page.
    const ink = primitives.slice(
      primitives.indexOf('    inverted: {'),
      primitives.indexOf('    invertedRow: {'),
    );
    expect(ink).toMatch(/backgroundColor: color\.ink/);
    expect(ink).not.toMatch(/Radius/);
    // And it declares its own surface, so the clock and battery are legible on
    // it — read off the header, so a fifth detail screen cannot forget.
    expect(primitives).toMatch(/variant === 'inverted'/);
    expect(primitives).toMatch(
      /useScreenBars\(\(dark \?\? inkHeader\) \? 'dark' : 'light', !embedded\)/,
    );
  });

  it('gives the permission card one even padding, all four sides', () => {
    // The card was `gapless`, which drops its bottom margin but keeps its 16 —
    // and then the list added 4 top and bottom and every row added 12 more
    // vertically and 16 horizontally, so the content sat 32 in and 32 down. It is
    // the card's ROW-LIST mode now: 8 either side, nothing vertically, and the
    // two outer rows close against the top and bottom borders.
    const cards = fs.readFileSync(
      path.join(__dirname, '..', 'inventory', 'UserCards.tsx'),
      'utf8',
    );
    // The rule: every row keeps its own padding; ONLY the first row's top and
    // the last row's bottom are trimmed, to 8. Two earlier passes took the
    // padding away from the whole group instead, and one of them also dropped
    // `minHeight` — which shrank the padding around every toggle in the card.
    expect(cards).toMatch(/<Card gapless hostsRows>/);
    // 24 at the sides: the card's row-list mode holds 8 and each row adds the
    // standard 16, so 8 + 16 = 24 from the card's edge. The two outer rows trim
    // their 12 to 8 at the top and bottom, and every row keeps its own 12
    // between rows.
    expect(cards).toMatch(
      /permRow: \{[\s\S]*?minHeight: slots\.rowMin,[\s\S]*?paddingHorizontal: layout\.cardPadding,[\s\S]*?paddingVertical: space\.x3,/,
    );
    expect(cards).toMatch(/permRowFirst: \{paddingTop: space\.x2\}/);
    expect(cards).toMatch(/permRowLast: \{paddingBottom: space\.x2\}/);
    expect(cards).toMatch(/i === 0 && styles\.permRowFirst/);
    expect(cards).toMatch(/i === rows\.length - 1 && styles\.permRowLast/);
    // The label and its caption are 4 apart, not flush.
    expect(cards).toMatch(/permText: \{flex: 1, minWidth: 0, gap: space\.x1\}/);
  });

  it('says the line count once on the picker, not twice', () => {
    const pickerHome = fs.readFileSync(
      path.join(__dirname, '..', 'PickerHomeScreen.tsx'),
      'utf8',
    );
    // `LATER · 1 line` and then `1 line` again on the single rack row: the same
    // number, sixty points apart. The per-rack count is only new information when
    // there is more than one rack.
    expect(pickerHome).toMatch(/\{restGroups\.length > 1 \? \(/);
    // The capsule row carries no padding of its own inside a card that already
    // pads 20 — it was 28 above and below, a 52-high capsule adrift in a channel
    // twice its height.
    expect(pickerHome).toMatch(
      /rackRow: \{flexDirection: 'row' as const, alignItems: 'center' as const\}/,
    );
  });

  it('lines the rack capsule up with its gauge on one centre line', () => {
    const primitives = fs.readFileSync(
      path.join(__dirname, '..', '..', 'ui', 'primitives.tsx'),
      'utf8',
    );
    // The gauge used to be a COLUMN — segments above, word below — centred against
    // a 52 px capsule, which put the segments ~12 px above the capsule's midline
    // and the word ~5 px below it. The capsule's centre line ran through the 8 px
    // GAP between them, so nothing in the gauge shared a line with the capsule.
    // Beside the capsule it is one band: segments and word on one row, centred.
    expect(primitives).toMatch(/inline\?: boolean;/);
    expect(primitives).toMatch(/<View style=\{inline \? styles\.fillWrapInline : styles\.fillWrap\}>/);
    expect(primitives).toMatch(
      /fillWrapInline: \{\s*\n\s*flexDirection: 'row' as const,\s*\n\s*alignItems: 'center' as const,/,
    );
    // `RackTag` is the only caller that asks for it — a card's own gauge row keeps
    // the stacked shape, which is right where the gauge is the subject.
    expect(primitives).toMatch(/big=\{picker\}\s*\n\s*\/\/ Beside the capsule, on one line[\s\S]*?inline\n/);
    const rackCards = fs.readFileSync(
      path.join(__dirname, '..', 'racks', 'RackCards.tsx'),
      'utf8',
    );
    expect(rackCards).not.toMatch(/<FillBar[^>]*inline/);
    // The row still centres them, which is what makes the shared line true.
    expect(primitives).toMatch(/rackTagRow: \{\s*\n\s*flexDirection: 'row' as const,\s*\n\s*alignItems: 'center' as const,/);
  });

  it('centres a pill in a Row\'s trailing slot instead of pinning it to the top', () => {
    // `Pill` and `RackTag` set `alignSelf: 'flex-start'` so a pill in a COLUMN
    // keeps its content width. A `Row` is flexDirection: 'row', so on a direct
    // child that same alignSelf lands on the VERTICAL axis — every pill used as a
    // row's trailing sat pinned to the top while the title and icon beside it were
    // centred. The Settings camera row's ON tag is where it showed; nineteen
    // `trailing=` call sites share the trap.
    const primitives = fs.readFileSync(
      path.join(__dirname, '..', '..', 'ui', 'primitives.tsx'),
      'utf8',
    );
    expect(primitives).toMatch(
      /\{trailing \? <View style=\{styles\.rowTrail\}>\{trailing\}<\/View> : null\}/,
    );
    // The slot is a COLUMN: the pill's alignSelf then means "content width", and
    // justifyContent puts it on the row's centre line.
    expect(primitives).toMatch(
      /rowTrail: \{\s*\n\s*flexDirection: 'column' as const,\s*\n\s*alignItems: 'flex-start' as const,\s*\n\s*justifyContent: 'center' as const,/,
    );
    const settings = fs.readFileSync(
      path.join(__dirname, '..', 'SettingsScreen.tsx'),
      'utf8',
    );
    // The camera row is the one that showed it: a status tag, not a toggle,
    // because the permission itself lives in system Settings.
    expect(settings).toMatch(/trailing=\{\s*\n\s*<Pill\s*\n\s*text=\{s\.on\}/);
  });

  it('gives every card that stacks components a gap of its own', () => {
    // `cardBody` is a plain padded box with NO gap, so a card that stacks title
    // over caption over capsule was relying on the type scale's line boxes and
    // nothing else. On the picker scale — where every role is bigger — the sheet
    // card's number, two pills, two count lines, a progress bar and an action all
    // ran together as one block.
    const primitives = fs.readFileSync(
      path.join(__dirname, '..', '..', 'ui', 'primitives.tsx'),
      'utf8',
    );
    expect(primitives).toMatch(/gap\?: number;/);
    expect(primitives).toMatch(/gap == null \? null : \{gap\}/);
    // Opt-in per card, NOT a default on `cardBody`: most cards in this app have
    // exactly one child and manage their own internal spacing, so a default gap
    // would land on top of that spacing everywhere.
    expect(primitives).toMatch(/cardBody: \{flex: 1, minWidth: 0, padding: layout\.cardPadding\}/);

    const pickerHome = fs.readFileSync(
      path.join(__dirname, '..', 'PickerHomeScreen.tsx'),
      'utf8',
    );
    // The picker's sheet card stacks six components; the up-next card stacks four.
    expect(pickerHome).toMatch(/<Card scale="picker" gapless gap=\{space\.x2\}>/);
    expect(pickerHome).toMatch(/scale="picker"\s*\n\s*gapless\s*\n\s*gap=\{space\.x3\}/);
    // ...and the sheets card, whose two columns lost the 12 that used to live on
    // the `row` wrapper when it was split in two.
    expect(sheetsCard).toMatch(/<Card gapless onPress=\{go\} padBottom=\{space\.x3\} gap=\{space\.x3\}>/);
  });

  it('leads the picker sheet card with the number, and lines the bare capsule up with the cards', () => {
    const pickerHome = fs.readFileSync(
      path.join(__dirname, '..', 'PickerHomeScreen.tsx'),
      'utf8',
    );
    // The number is the title and the tags are the state: it was two pills first
    // and the sheet number third, on the screen a picker opens to find out WHICH
    // job they are on. Same order as the staff sheets board.
    const card = pickerHome.slice(
      pickerHome.indexOf('const sheetCard'),
      pickerHome.indexOf('const upNext'),
    );
    expect(card.indexOf('{active.number}')).toBeLessThan(card.indexOf('styles.tagRow'));
    expect(card.indexOf('styles.tagRow')).toBeLessThan(card.indexOf("tr('linesWord')"));
    // The bare rack group header under "later" borrows the cards' own padding, so
    // the capsule sits on the cards' TEXT column instead of 20 px to the left of
    // it. Same element, one left edge, on one screen.
    expect(pickerHome).toMatch(
      /groupHead: \{[\s\S]*?paddingHorizontal: layout\.cardPaddingPicker,/,
    );
  });

  it('prints the sync clock once, in the header, and not again in the card', () => {
    // The caption used to be `[sub, syncBit]`, and `syncState` then printed the
    // SAME string beside the green dot: the picker read
    // `Picker One · LIVE 00:54 ● Live · LIVE 00:54`. The clock is the sync state,
    // so it belongs to `syncState`; `sub` is the screen's own subtitle.
    const primitives = fs.readFileSync(
      path.join(__dirname, '..', '..', 'ui', 'primitives.tsx'),
      'utf8',
    );
    expect(primitives).toMatch(/const navSub = sub;/);
    expect(primitives).not.toMatch(/\[sub, liveOn \? syncBit : ''\]/);
    // ...and the picker's sheet card does not repeat it either: it was `live.clock`,
    // the same value, forty points below the header's copy.
    const pickerHome = fs.readFileSync(
      path.join(__dirname, '..', 'PickerHomeScreen.tsx'),
      'utf8',
    );
    const sheetCard = pickerHome.slice(
      pickerHome.indexOf('const sheetCard'),
      pickerHome.indexOf('const upNext'),
    );
    expect(sheetCard).not.toMatch(/\{live\.clock\}/);
    expect(pickerHome).not.toMatch(/sheetTop:/);
  });

  it('fixes the All labels screen: the bar is out of the scroll, the heading is not floating', () => {
    const labels = fs.readFileSync(
      path.join(__dirname, '..', 'LabelsPdfScreen.tsx'),
      'utf8',
    );
    // The Save bar was a child of `Screen`, so it was inside the body's scroll:
    // it sat under the preview with its hairline cutting the card's bottom edge
    // (the card looked clipped) and everything below it was dead space.
    expect(labels).toMatch(/<Screen[\s\S]*?footer=\{saveBar\}/);
    expect(labels).toMatch(/bodyBottom=\{space\.x0\}/);
    // The bar itself is defined once, outside the body.
    expect(labels.match(/<BottomBar>/g)).toHaveLength(1);
    // `Page 1 of 1` is a top-level sibling in a `Stack gap="x3"`, so the row
    // heading's own 14 above and 16 below stacked with that 12 into 26 and 28
    // around a single line of text.
    expect(labels).toMatch(
      /<SectionHeader\s*\n\s*row\s*\n\s*top=\{space\.x0\}\s*\n\s*bottom=\{space\.x0\}/,
    );
    // Every page is drawn, not the first: `active.slice(0, PER_PAGE)` under a
    // "Page 1 of 3" heading put thirteen of fourteen racks in the PDF and on no
    // part of the screen.
    expect(labels).not.toMatch(/const preview = /);
    expect(labels).toMatch(/pageRows\.map\(\(rows, pageIndex\) =>/);
    expect(labels).toMatch(/title=\{s\.pageOf\(pageIndex \+ 1, pages\)\}/);
    // A zone that filters to nothing is not a godown with no racks, and must not
    // tell someone to create one.
    expect(labels).toMatch(/zone === 'all' \? s\.noRacksToPrint : s\.noRacksInZone\(zoneLabel\)/);
    // The zone chips' "no filter" chip is a string like everything else here.
    expect(labels).not.toMatch(/label: 'All'/);
    expect(labels).toMatch(/label: s\.allZones, value: 'all'/);
  });

  it('pushes the ink header status bar to iOS, which the registry cannot reach', () => {
    // `useScreenBars` is the ANDROID window flag; `edges.ts` says iOS ignores it.
    // iOS reads `statusBarStyle` off the screen's options, so the ink block has
    // to push one — otherwise the clock and battery are dark on black and the
    // declaration is a no-op on the very platform it was reported on.
    const primitives = fs.readFileSync(
      path.join(__dirname, '..', '..', 'ui', 'primitives.tsx'),
      'utf8',
    );
    expect(primitives).toMatch(/useInkHeaderStatusBar\(inkHeader && !embedded\)/);
    const hook = fs.readFileSync(
      path.join(__dirname, '..', '..', 'navigation', 'statusBar.ts'),
      'utf8',
    );
    expect(hook).toMatch(/navigation\.setOptions\(\{statusBarStyle: style\}/);
    // The ink block is `color.ink`, the one surface that is the opposite
    // lightness of the page: near-black block wants light glyphs in the light
    // theme, near-white block wants dark ones in the dark theme.
    // The value itself is asserted where it can be BEHAVIOURALLY checked — that
    // the ink block's glyphs are the opposite of the page's — in
    // `platform/__tests__/systemBars.test.ts`. Here we only need the primitive to
    // be the one that exists and to be wired to the header's variant.
    const nav = fs.readFileSync(
      path.join(__dirname, '..', '..', 'platform', 'navigation.ts'),
      'utf8',
    );
    expect(nav).toMatch(/export const statusBarStyleForInk/);
  });

  it('gives each stock sub-tab search bar its own 16 above it', () => {
    // Standing the embedded `BodyTop` down took the gap away from the field too,
    // and the field is the first thing under the toolbar on all four sub-tabs.
    // The band above a search bar belongs to the search bar, not to the top of a
    // list — that is what the white band was.
    for (const f of ['RacksScreen', 'CatalogScreen', 'HistoryScreen', 'FindStockScreen']) {
      const src = fs.readFileSync(path.join(__dirname, '..', f + '.tsx'), 'utf8');
      expect(src).toMatch(/searchTop: \{paddingTop: space\.x4\}/);
      expect(src).toMatch(/<View style=\{embedded \? styles\.searchTop : null\}>/);
    }
    // ...and only embedded: standalone the shell's own BodyTop supplies it, and
    // a second 16 would make 32.
  });

  it('gives the picker strip one gap, not two', () => {
    // `22 — All`: the chip pills end at y 188 and the strip's border is at 198 —
    // 10. The toolbar owns 12 below; `filters` used to add 12 of its own, so the
    // strip sat 24 down.
    expect(sheets).toMatch(/filters: \{gap: space\.x3\}/);
    expect(sheets).not.toMatch(/filters: \{[^}]*paddingBottom/);
  });

  it('leaves 12 under the tags row, as the frame draws it', () => {
    // The card's last row is a row of tags; 16 on all four sides reads
    // bottom-heavy against `22 — All`.
    expect(sheetsCard).toMatch(/padBottom=\{space\.x3\}/);
    expect(primitives).toMatch(/padBottom\?: number;/);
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