import fs from 'fs';
import path from 'path';

/**
 * STEP 8 — STOCK IN, STOCK OUT, INBOX, PINNED FROM THE PIXELS.
 *
 * `design/pages/05-staff-sheets-stock.html` boards `Stock In`, `Stock Out`
 * and `Inbox` define these screens (renders: `design/renders/step8/`). None of
 * them can be mounted in jest — store, theme, vision-camera, lucide — so the
 * structure is read from source, the way `staffFlows.test.ts` reads Home and
 * Sheets. What source can prove is the part that matters here: which state a
 * screen can be in, what gates each one, and that the copy lives in a strings
 * map rather than in the layout.
 */

const read = (f: string): string =>
  fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

const stockIn = read('stock/StockInScreen.tsx');
const stockOut = read('stock/StockOutScreen.tsx');
const stockBody = read('stock/StockBody.tsx');
const stockStrings = read('stock/strings.ts');
const inEditor = read('stock/InLineEditor.tsx');
const outEditor = read('stock/OutLineEditor.tsx');
const rackPicker = read('stock/RackPickerPanel.tsx');
const stockSheets = read('stock/StockSheets.tsx');
const addItems = read('stock/AddItemsSheet.tsx');
const stockShared = read('stock/shared.tsx');
const stockFlows = read('stock/flows.ts');

const inbox = read('inbox/InboxScreen.tsx');
const problems = read('inbox/ProblemsTab.tsx');
const requests = read('inbox/RequestsTab.tsx');
const desk = read('inbox/DeskTab.tsx');
const resolve = read('inbox/ResolvePanel.tsx');
const review = read('inbox/ReviewPanel.tsx');
const recent = read('inbox/RecentSection.tsx');
const inboxStrings = read('inbox/strings.ts');

const scanChrome = fs.readFileSync(
  path.join(__dirname, '..', '..', 'ui', 'scan', 'ScanChrome.tsx'),
  'utf8',
);
const linesList = fs.readFileSync(
  path.join(__dirname, '..', '..', 'ui', 'scan', 'LinesList.tsx'),
  'utf8',
);
const qtyEditor = fs.readFileSync(
  path.join(__dirname, '..', '..', 'ui', 'scan', 'QtyEditor.tsx'),
  'utf8',
);
const primitives = fs.readFileSync(
  path.join(__dirname, '..', '..', 'ui', 'primitives.tsx'),
  'utf8',
);

/** Strip comments so prose that explains a rule cannot satisfy one. */
const code = (src: string): string =>
  src
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1');

describe('Stock In — the eight frames, in frame order', () => {
  it('leads with the caption row, not a dark camera header', () => {
    // `20 — Scanning`: child header, then the number in an outlined pill, the
    // status tag, and `Saved 11:06`. That row is `ScanCaption`, drawn by the
    // shell both stock screens share.
    expect(stockBody).toMatch(/<AppHeader\s*\n?\s*variant="child"/);
    expect(stockBody).toMatch(/<ScanCaption/);
    expect(stockBody).toMatch(/number=\{sheet\?\.number \?\? ''\}/);
    expect(stockBody).toMatch(/saved=\{[\s\S]*?savedLabel/);
    // No dark header survives: the chrome is a plate on a white screen now.
    expect(code(scanChrome)).not.toMatch(/scanBg[\s\S]{0,40}header/);
  });

  it('draws the finder as an inset plate with the search under it', () => {
    expect(scanChrome).toMatch(/<FinderPlate/);
    expect(scanChrome).toMatch(/size="staff"/);
    // No source switch any more: the camera is the only source.
    expect(scanChrome).not.toMatch(/variant="pills"/);
    expect(scanChrome).not.toMatch(/value: 'gun'|setPreference|gunWins/);
    expect(scanChrome).toMatch(/placeholder="Search catalog"/);
  });

  it('puts the lines list under a Lines header with the running total', () => {
    expect(stockIn).toMatch(/title=\{s\.lines\}/);
    expect(stockIn).toMatch(/meta=\{s\.linesMeta\(lines\.length, lineUnits\)\}/);
    // The STACKED heading — title, then `3 lines, 170 units` under it — and the
    // add capsule in its right slot. `SectionHeader` lays the stacked variant
    // out as a row so the accessory has somewhere to sit; without one it is the
    // plain column again.
    expect(linesList).toMatch(/<SectionHeader\s*\n\s*title=\{title\}/);
    expect(linesList).toMatch(/meta=\{meta\}/);
    expect(primitives).toMatch(/sectionHeaderStacked: \{/);
    expect(primitives).toMatch(/accessory \? styles\.sectionHeaderStacked : styles\.sectionHeader,/);
    // Photo frame, barcode, quantity with its unit, rack pill, chevron.
    expect(linesList).toMatch(/<SkuPhoto sku=\{sku\} size=\{48\}/);
    expect(linesList).toMatch(/<RackTag code=\{line\.rackCode\}/);
    expect(linesList).toMatch(/onPress=\{onPress\}/);
  });

  it('holds ONE list in the body: the lines, and the way to the catalog', () => {
    // NOT both, and not in the body at all. A line card's tap REMOVES that
    // line; a catalog card's tap ADDS one. Stacked in one scroll they were the
    // same card with the same gesture and opposite outcomes — which is how a
    // mis-tap deletes a counted line on a screen that is holding a scanner.
    // So the catalog moved into its own sheet and the body keeps the lines.
    for (const screen of [stockIn, stockOut]) {
      // NEVER both. With no lines the body is the catalog and the search field
      // above filters it — there is no list of rows that delete, so nothing
      // destructive sits beside it. Once there is a line the catalog leaves the
      // body for the sheet, because now there is.
      expect(screen).toMatch(/lines\.length === 0 \? \(/);
      expect(screen).toMatch(/<CatalogPicker/);
      expect(screen).toMatch(/<LinesList/);
      // Two doors to the sheet, at both ends of the lines list: the heading's
      // capsule for someone who has not read the list yet, and the row under it
      // for someone who has read to the bottom. Neither moves relative to what
      // the reader is looking at.
      expect(screen).toMatch(/onAddItem=\{\(\) => setBrowsing\(true\)\}/);
      expect(screen).toMatch(/addLabel=\{s\.addItem\}/);
      expect(screen).toMatch(/<AddAnotherItem onPress=\{\(\) => setBrowsing\(true\)\} \/>/);
      // The sheet is the catalog, and it is only up when the editor and (on
      // the way out) the rack tiles are not — never a sheet on a sheet.
      expect(screen).toMatch(/<AddItemsSheet/);
      expect(screen).toMatch(/visible=\{browsing && !editor/);
      expect(screen).toMatch(/onSearchFocus=\{focused => focused && setBrowsing\(true\)\}/);
      expect(screen).not.toMatch(/linesEmpty|searchRef/);
    }
    // A CAPSULE, not a bare `+`: a heading's control has to say what it does.
    expect(linesList).toMatch(/const AddLineButton = \(\{label, onPress\}/);
    expect(linesList).toMatch(/accessory=\{\s*onAddItem \? <AddLineButton/);
    expect(linesList).toMatch(/<T v="btn" color="inverse"/);
    expect(linesList).toMatch(/borderRadius: radius\.pill,/);
    // With no lines `LinesList` draws nothing at all: the screen shows the
    // catalog in the body then, so there is never an empty heading above it.
    expect(linesList).toMatch(/if \(lines\.length === 0\) return null;/);
    expect(primitives).toMatch(/accessory\?: React\.ReactNode;/);
    // The sheet owns the one search: the screen's field is the same query, not
    // a second one, so there is one search and one answer.
    expect(addItems).toMatch(/query: string;/);
    expect(addItems).toMatch(/onQuery: \(q: string\) => void;/);
    expect(addItems).toMatch(/autoFocus/);
    expect(stockIn).toMatch(/query=\{query\}/);
    expect(stockOut).toMatch(/query=\{query\}/);
    // A draft with no live line is not offered back: the sheet is created
    // before the first line lands, so an empty one is a real leftover, and
    // `20 — Draft found` on "0 lines" is not work to resume.
    expect(stockShared).toMatch(
      /\.filter\(s => s\.type === type && liveLines\(s\)\.length > 0\)/,
    );
    // Scoped to the OFFER, never the selector: `myDrafts` feeds the beforeIds
    // of the first-line write, and the draft looked for there has zero lines by
    // definition.
    expect(read('../store/selectors.ts')).toMatch(
      /export const myDrafts = \(sheets: Sheet\[\], meId: string \| null\): Sheet\[\] =>\s*\n?\s*sheets\.filter\(s => s\.status === 'draft' && s\.createdBy === meId\);/,
    );
    // And it says what it is adding to, so the list below is never read as a
    // replacement for the lines already counted.
    expect(addItems).toMatch(/lineCount > 0/);
    expect(addItems).toMatch(/s\.ontoSheet\(s\.linesMeta\(lineCount, lineUnits\)\)/);
  });

  it('disables DONE at zero lines, with the count as its second line', () => {
    // `20 — Scanning`: the black pill reads `Done` over `3 lines, 170 units`.
    expect(stockIn).toMatch(/label=\{s\.done\}\n/);
    expect(stockIn).toMatch(/secondLine=\{s\.linesMeta\(lines\.length, lineUnits\)\}/);
    expect(stockIn).toMatch(/disabled=\{!canFinish\}/);
    // And `canFinish` is the same guard the store call takes, so the pill can
    // never be enabled on a sheet the write would refuse.
    expect(stockShared).toMatch(
      /export const canFinish = \(sheet: Sheet \| undefined\) =>\s*liveLines\(sheet\)\.length > 0;/,
    );
    expect(stockFlows).toMatch(
      /if \(!sheet \|\| doneBusy \|\| !canFinish\(sheet\)\) \{\s*return;\s*\}/,
    );
  });

  it('shows the draft offer as a BottomSheet, never a global action sheet', () => {
    expect(stockSheets).toMatch(/export const DraftResumeSheet/);
    expect(stockSheets).toMatch(/<BottomSheet title=\{s\.draftFound\}/);
    expect(stockSheets).toMatch(/label=\{s\.continue\(sheet\.number\)\}/);
    expect(stockSheets).toMatch(/label=\{s\.startNew\}/);
  });

  it('draws the unknown-barcode and requested states inline, as the frames do', () => {
    // `20 — New barcode, FM` / `, manager` / `20 — Requested` put the card
    // under a bare 120 plate, not behind a sheet.
    expect(stockIn).toMatch(/plateBox=\{refusal \? 'bare' : 'full'\}/);
    expect(stockIn).toMatch(/<RefusalCard/);
    expect(read('stock/StockPieces.tsx')).toMatch(
      /actionLabel=\{canCreateSku \? s\.createItem : canRequest \? s\.requestItem : null\}/,
    );
    expect(read('stock/StockStates.tsx')).toMatch(
      /<Pill text=\{s\.requested\} tone="warn" \/>/,
    );
  });

  it('opens the sheet on Done and assigns inline, then moves on', () => {
    // `20 — Done, assign`: NEEDS PICKER, the ready card, the free-picker
    // chips, and Leave / Assign in the bar.
    expect(stockIn).toMatch(/<ReadyCard/);
    expect(stockIn).toMatch(/<PickerChips/);
    expect(stockIn).toMatch(/label=\{s\.leave\}/);
    expect(stockIn).toMatch(/label=\{s\.assign\(picked\)\}/);
    expect(read('stock/useStockIn.ts')).toMatch(
      /app\.assignSheet\(\{sheet: sheet\.id, picker\}\)/,
    );
    expect(read('stock/useStockIn.ts')).toMatch(
      /navigation\.replace\('SheetDetail', \{id: sheet\.id\}\)/,
    );
  });

  it('keeps the inward close rule: keep the draft, ask nothing', () => {
    const flow = code(read('stock/useStockIn.ts'));
    expect(flow).toMatch(
      /const close = \(\) => \{[\s\S]*?navigation\.goBack\(\);[\s\S]*?\};/,
    );
    expect(flow).not.toMatch(/cancelSheet/);
    expect(read('stock/useStockIn.ts')).toMatch(/s\.draftKept\(sheet\.number\)/);
  });

  it('has no copy outside its strings map', () => {
    expect(stockStrings).toMatch(/export const stockStrings = \{/);
    for (const screen of [stockIn, stockOut, inEditor, outEditor, rackPicker]) {
      expect(code(screen)).not.toMatch(
        /'(STOCK|IN|OUT)|"Lines"|'Scan again'|'Nothing moves'/,
      );
    }
  });
});

describe('Stock In — the line editor', () => {
  it('is a BottomSheet with the item name as the title', () => {
    expect(inEditor).toMatch(
      /<BottomSheet title=\{sku\.name\} onClose=\{onDiscard\} detents=\{\['content', 'full'\]\}>/,
    );
  });

  it('boxes or units, one stepper, and the math line', () => {
    // `20 — Line editor`: Boxes/Units two-up, the label over a 48 stepper,
    // then `5 × 10` and `50 units`.
    expect(qtyEditor).toMatch(/label: 'Boxes', value: 'box'/);
    expect(qtyEditor).toMatch(/label: 'Units', value: 'unit'/);
    expect(qtyEditor).toMatch(/<Stepper/);
    // `5 × 10` — grouped, so a five-figure box count reads like the total
    // beside it; at the frame's own numbers it is character-for-character `5 × 10`.
    expect(qtyEditor).toMatch(
      /\$\{boxes\.toLocaleString\('en-IN'\)\} × \$\{perBox\}/,
    );
    expect(qtyEditor).toMatch(/\{total\.toLocaleString\('en-IN'\)\}/);
    expect(inEditor).toMatch(/<QtyEditor/);
  });

  it('names the merged line in a card and turns ADD into UPDATE', () => {
    expect(inEditor).toMatch(/const MergedCard = \(\{total\}: \{total: number\}\) => \{/);
    expect(inEditor).toMatch(/s\.mergedNow\(total\)/);
    expect(inEditor).toMatch(/\? s\.updateTo\(existingQty \+ total\)/);
    expect(inEditor).toMatch(/s\.addLine\(total, chosen\?\.code \?\? ''\)/);
    expect(inEditor).toMatch(/existingQty > 0 \? <MergedCard/);
  });

  it('offers the racks as 48 pills and shows the chosen rack\'s fill card', () => {
    expect(inEditor).toMatch(/<RackChips/);
    expect(inEditor).toMatch(/<FillBar/);
    expect(inEditor).toMatch(/<RackTag code=\{chosen\.code\}/);
  });
});

describe('Stock Out — the six frames', () => {
  it('is the same frame with an OUT tag and the same two-line Done pill', () => {
    expect(stockBody).toMatch(/direction === 'in' \? s\.in : s\.out/);
    expect(stockOut).toMatch(/secondLine=\{s\.linesMeta\(lines\.length, lineUnits\)\}/);
    expect(stockOut).toMatch(/disabled=\{!canFinish\(sheet\)\}/);
  });

  it('replaces the finder with the rack tiles once an item is identified', () => {
    // `21 — Rack tiles` is inline: the identity card, then `Take from`, then
    // one tile per rack. A sheet would cover the decision it exists for.
    expect(stockOut).toMatch(/<RackPickerPanel/);
    expect(rackPicker).toMatch(/<SectionHeader title=\{s\.takeFrom\}/);
    expect(rackPicker).toMatch(/<SkuPhoto sku=\{sku\} size=\{48\}/);
  });

  it('gives each tile the code, the gauge, the tags and the available numeral', () => {
    expect(rackPicker).toMatch(/\{s\.onHand\(cell\.onHand\)\}/);
    expect(rackPicker).toMatch(/<FillBar/);
    expect(rackPicker).toMatch(/text="Reserved" tone="warn"/);
    expect(rackPicker).toMatch(/text="Incoming" tone="in"/);
    expect(rackPicker).toMatch(/s\.reservedOn\(cell\.reservedOn\)/);
    // Green when there is stock, red when there is none, ink when selected.
    expect(rackPicker).toMatch(
      /const availableTone = dead \? 'bad' : selected \? 'inverse' : 'ok';/,
    );
  });

  it('disables a rack at zero available and dims only what the frame dims', () => {
    expect(rackPicker).toMatch(/const dead = cell\.available === 0;/);
    expect(rackPicker).toMatch(/onPress=\{dead \? undefined : onPress\}/);
    expect(rackPicker).toMatch(/disabled=\{dead\}/);
    // The on-hand line and the fill word stay legible — that is the row a
    // picker has to be able to read.
    expect(rackPicker).toMatch(/dead && !selected && styles\.dim/);
  });

  it('says everything is reserved when nothing is available', () => {
    expect(rackPicker).toMatch(/available === 0 \?/);
    expect(rackPicker).toMatch(/title=\{cells\.length === 0 \? s\.notOnAnyRack : s\.allReserved\}/);
    expect(rackPicker).toMatch(/s\.allReservedBody\(onHand, reservingSheets\)/);
  });

  it('caps the line editor at what the rack can still give', () => {
    // `21 — Line editor` shows `N available` in the header row and the
    // stepper cannot pass it; `21 — Capped` names the ceiling and the way out.
    expect(outEditor).toMatch(/available: number;/);
    // One ceiling, resolved per lens: `cap` is `max` in units and
    // `floor(max / perBox)` in boxes, so a cap of 380 units is 38 boxes of 10
    // and never 380 boxes. Both steppers — there is now one, drawn for whichever
    // lens is up — and the quick keys are held to it.
    expect(qtyEditor).toMatch(
      /const cap = isBox \? \(max != null \? Math\.floor\(max \/ perBox\) : null\) : \(max \?\? null\);/,
    );
    // A rack can hold less than one box, so the stepper's ceiling is floored at
    // the one box it must be able to show; the over-cap note carries the truth.
    expect(qtyEditor).toMatch(
      /const stepMax = cap == null \? 999999 : Math\.max\(1, cap\);/,
    );
    expect(qtyEditor).toMatch(/max=\{stepMax\}/);
    expect(qtyEditor).toMatch(/const next = Math\.max\(1, Math\.min\(n, cap \?\? n\)\);/);
    expect(outEditor).toMatch(/const ready = total >= 1 && total <= available;/);
    expect(outEditor).toMatch(/atCap \? s\.maxHere\(available\) : s\.reservedNow/);
    expect(outEditor).toMatch(/s\.pickAnother/);
    expect(outEditor).toMatch(/label=\{s\.reserve\(total\)\}/);
    // The write re-reads the rack's available rather than trusting the editor.
    expect(read('stock/useStockOut.ts')).toMatch(
      /const available = a\.qty\(rack\.code, sku\.code\)\.available;[\s\S]*?if \(total < 1 \|\| total > available\) \{\s*return;\s*\}/,
    );
  });

  it('refuses a code that was never received, inline', () => {
    // `21 — Never received`: the red disc, the code, and Scan again. No
    // request verb — items are not created on the way out.
    expect(stockOut).toMatch(/<UnknownCodeCard/);
    expect(stockOut).toMatch(/icon="circle-x"/);
    expect(stockOut).toMatch(/title=\{s\.neverReceived\}/);
    expect(stockOut).toMatch(/actionLabel=\{null\}/);
  });

  it('asks before releasing on close, in a BottomSheet', () => {
    // `21 — Close draft`: what it holds, Keep draft, Release N units.
    expect(stockSheets).toMatch(/export const CloseDraftSheet/);
    expect(stockSheets).toMatch(/<BottomSheet title=\{s\.closeTitle\(sheet\.number\)\}/);
    expect(stockSheets).toMatch(/label=\{s\.keepDraft\}/);
    expect(stockSheets).toMatch(/variant="destructive"[\s\S]*?label=\{s\.release\(held\)\}/);
    expect(stockSheets).toMatch(/disabled=\{busy \|\| held === 0\}/);
    expect(code(read('stock/useStockOut.ts'))).toMatch(/cancelSheet/);
  });
});

describe('Inbox — the fourteen frames', () => {
  it('names the three queues one word each, as the chips do', () => {
    // The route names are longer than the frames draw: `Problems`,
    // `Requests`, `Desk`.
    expect(inboxStrings).toMatch(/problems: 'Problems'/);
    expect(inboxStrings).toMatch(/requests: 'Requests'/);
    expect(inboxStrings).toMatch(/desk: 'Desk'/);
    expect(inbox).toMatch(/<ChipRow/);
  });

  it('counts each queue, and only once the data has arrived', () => {
    // `24 — Problems` reads `Problems 2`; `24 — Problems, loading` reads
    // `Problems` alone. A zero while loading is a lie the floor would act on.
    expect(inbox).toMatch(/const loaded = !live\.busy;/);
    expect(inbox).toMatch(/problems: loaded \? problems\.length : undefined/);
    expect(inbox).toMatch(/requests: loaded \? requests\.length : undefined/);
    expect(inbox).toMatch(/desk: loaded \? desk\.length : undefined/);
  });

  it('gates each queue on its desk permission', () => {
    expect(inbox).toMatch(/app\.can\('resolve_issue'\)/);
    expect(inbox).toMatch(/app\.can\('approve_catalog'\)/);
    expect(inbox).toMatch(/app\.can\('confirm_receipt'\)/);
    expect(inbox).toMatch(/permitted\.length === 0/);
  });

  it('swaps the queue for the receipts behind Last 7 days', () => {
    expect(inbox).toMatch(/<Toggle[\s\S]*?value=\{showRecent\}/);
    expect(inbox).toMatch(/\{s\.last7\}/);
    expect(inbox).toMatch(/<RecentSection \/>/);
    // Nothing to swap away from while the queue is empty, so no switch.
    expect(inbox).toMatch(/rows\.length > 0 \|\| showRecent \?/);
  });

  it('draws a problem row with its tag, its rack and its count', () => {
    expect(problems).toMatch(/s\.sheetLine\(/);
    expect(problems).toMatch(/differs=\{counted != null && counted !== asked\}/);
    expect(read('inbox/shared.tsx')).toMatch(/<Pill text=\{s\.problemTag\}/);
    expect(read('inbox/shared.tsx')).toMatch(/<RackTag code=\{rackCode\}/);
    expect(read('inbox/shared.tsx')).toMatch(/color=\{differs \? 'bad' : 'primary'\}/);
    // The voice note gets its own row under the card, as the frame draws it.
    expect(problems).toMatch(/<VoiceNotePlayer path=\{issue\.voicePath\} \/>/);
  });

  it('skeletons the row shape while loading, on all three tabs', () => {
    expect(read('inbox/shared.tsx')).toMatch(/export const SkeletonRows/);
    expect(read('inbox/shared.tsx')).toMatch(/<Skeleton h=\{48\} w=\{48\} \/>/);
    for (const tab of [problems, requests, desk]) {
      expect(tab).toMatch(/live\.busy \? \(\s*<SkeletonRows \/>/);
      expect(tab).toMatch(/<OfflineState/);
    }
  });

  it('gives each queue its own empty state', () => {
    expect(problems).toMatch(/title=\{s\.noProblems\}/);
    expect(requests).toMatch(/title=\{s\.noRequests\}/);
    expect(desk).toMatch(/title=\{s\.nothingAtDesk\}/);
  });

  it('puts Reject and Approve under the request, and Received under the desk row', () => {
    expect(requests).toMatch(/variant="destructive"[\s\S]*?label=\{s\.reject\}/);
    expect(requests).toMatch(/label=\{s\.approve\}\s*\n\s*icon="check"/);
    expect(desk).toMatch(/label=\{s\.received\}\s*\n\s*icon="check"/);
    // Outside the card: a list-level action must not share the row's hit area.
    expect(desk).toMatch(/<DeskRow[\s\S]*?<PrimaryButton/);
    expect(requests).toMatch(/<Card gapless onPress=\{[\s\S]*?<\/Card>\s*<View style=\{actions\}>/);
  });

  it('keeps the recent section read-only', () => {
    expect(recent).toMatch(/<Row/);
    expect(code(recent)).not.toMatch(/onPress/);
    expect(code(recent)).not.toMatch(/PrimaryButton|Button/);
  });
});

describe('Resolve panel — `24 — Resolve`', () => {
  it('is a BottomSheet over the list', () => {
    expect(resolve).toMatch(/<BottomSheet title=\{s\.resolveTitle\} onClose=\{onClose\}>/);
  });

  it('leads with the rack and the counted-against-asked pair', () => {
    expect(resolve).toMatch(/<RackTag code=\{line\.rackCode\}/);
    expect(resolve).toMatch(/s\.of\(counted \?\? 0, asked\)/);
    expect(resolve).toMatch(/color="bad"/);
  });

  it('hides ACCEPT COUNT when the picker gave no count', () => {
    // Accepting a number nobody said is a guess, so with `counted == null`
    // there is no accept row, no accept CTA and no fill gauge.
    expect(resolve).toMatch(
      /const canAccept = counted != null && !\(isOut && counted > asked\);/,
    );
    expect(resolve).toMatch(/if \(canAccept && counted != null\) \{\s*choices\.push/);
    expect(resolve).toMatch(
      /\{canAccept && counted != null \? \(\s*<PrimaryButton\s*label=\{acceptWord\}/,
    );
    expect(resolve).toMatch(/canAccept && counted != null && counted > 0 \? \(/);
  });

  it('offers exactly the four resolutions the frame draws', () => {
    for (const word of ['s.changeRack', 's.sendBack', 's.dismissLine']) {
      expect(resolve).toContain(word);
    }
    expect(resolve).toMatch(/icon: 'check'/);
    expect(resolve).toMatch(/icon: 'warehouse'/);
    expect(resolve).toMatch(/icon: 'undo-2'/);
    expect(resolve).toMatch(/icon: 'circle-x'/);
  });

  it('confirms every choice before it writes', () => {
    expect(resolve).toMatch(/await confirm\(\{/);
    expect(resolve).toMatch(/destructive: resolution === 'dismissed'/);
    expect(resolve).toMatch(/app\.resolveIssue\(\{/);
    expect(resolve).toMatch(/resolution,[\s\S]*?newRack: rackId/);
  });
});

describe('Review panel — `24 — Approve`', () => {
  it('edits the name, the code and the pack side by side', () => {
    expect(review).toMatch(
      /<BottomSheet title=\{s\.approveTitle\} onClose=\{onClose\} detents=\{\['content', 'full'\]\}>/,
    );
    expect(review).toMatch(/<Field label=\{s\.name\} value=\{name\} onChange=\{setName\} \/>/);
    expect(review).toMatch(/label=\{s\.code\}/);
    expect(review).toMatch(/label=\{s\.perBoxLabel\}/);
  });

  it('shows the photo the picker attached, and takes a new one', () => {
    expect(review).toMatch(/<PhotoFrame/);
    expect(review).toMatch(/editable/);
    expect(review).toMatch(/photoUri \? s\.photoAdded : s\.photoAdd/);
  });

  it('approves and rejects through the store, refusing with a reason', () => {
    expect(review).toMatch(/app\.approveCatalogRequest\(\{/);
    expect(review).toMatch(/app\.rejectCatalogRequest\(\{request: request\.id, reason: why\}\)/);
    expect(review).toMatch(/disabled=\{busy \|\| why\.trim\(\)\.length < 3\}/);
    expect(review).toMatch(/s\.rejectBody\(request\.name\)/);
  });

  it('carries the row actions up to the screen, same store calls', () => {
    expect(inbox).toMatch(/app\.approveCatalogRequest\(\{/);
    expect(inbox).toMatch(/app\.rejectCatalogRequest\(\{/);
    expect(inbox).toMatch(/app\.confirmReceipt\(\{sheet: sheet\.id\}\)/);
    expect(inbox).toMatch(/go\('SheetDetail', \{id\}\)/);
  });
});

describe('the shared scan components — built once, used by both screens', () => {
  it('one scan block, drawn by the shell both stock screens share', () => {
    expect(stockBody).toMatch(/<ScanChrome/);
    expect(stockIn).not.toMatch(/<ScanChrome/);
    expect(stockOut).not.toMatch(/<ScanChrome/);
  });

  it('one lines list and one catalog picker, both screens', () => {
    expect(stockIn).toMatch(/<LinesList/);
    expect(stockOut).toMatch(/<LinesList/);
    expect(stockIn).toMatch(/<AddItemsSheet/);
    expect(stockOut).toMatch(/<AddItemsSheet/);
  });

  it('one qty editor, with the ceiling coming from its caller', () => {
    expect(qtyEditor).toMatch(/export const QtyEditor/);
    expect(qtyEditor).toMatch(/<Segmented\s*\n\s*variant="pills"/);
    expect(qtyEditor).toMatch(/<Stepper/);
    // The primitives supply both the two-up and the stepper; the editor adds
    // no type, no colour and no radius of its own.
    expect(code(qtyEditor)).not.toMatch(/fontSize|borderRadius|#[0-9a-fA-F]{6}/);
  });

  it('the two-up and the fill gauge are primitives, not local styles', () => {
    expect(primitives).toMatch(/export const Segmented/);
    expect(primitives).toMatch(/variant === 'pills'/);
    expect(primitives).toMatch(/export const FillBar/);
    expect(primitives).toMatch(/onInk\?: boolean;/);
    // `Segmented` renders the label through <T>, so no screen spells a size.
    expect(primitives).toMatch(/<T\s*\n\s*v="btn"\s*\n\s*color=\{on \? 'inverse' : 'primary'\}/);
  });
});

describe('the two sheets are BottomSheets and nothing else', () => {
  it('never touches the global action-sheet store', () => {
    const files = [
      'stock/StockInScreen.tsx',
      'stock/StockOutScreen.tsx',
      'stock/InLineEditor.tsx',
      'stock/OutLineEditor.tsx',
      'stock/RackPickerPanel.tsx',
      'stock/StockSheets.tsx',
      'stock/StockStates.tsx',
      'stock/StockPieces.tsx',
      'stock/StockBody.tsx',
      'stock/shared.tsx',
      'stock/flows.ts',
      'stock/selectors.ts',
      'stock/strings.ts',
      'stock/useStockIn.ts',
      'stock/useStockOut.ts',
      'inbox/InboxScreen.tsx',
      'inbox/ProblemsTab.tsx',
      'inbox/RequestsTab.tsx',
      'inbox/DeskTab.tsx',
      'inbox/ResolvePanel.tsx',
      'inbox/ResolveChoices.tsx',
      'inbox/ResolveRack.tsx',
      'inbox/ReviewPanel.tsx',
      'inbox/RecentSection.tsx',
      'inbox/shared.tsx',
      'inbox/strings.ts',
    ];
    const offenders = files.filter(f =>
      /ActionSheet|ReasonSheet/.test(read(f)),
    );
    expect(offenders).toEqual([]);
  });

  it('uses the platform confirm for the destructive writes', () => {
    expect(stockFlows).toMatch(/import \{confirm, success as hapticSuccess\}/);
    expect(resolve).toMatch(/import \{confirm, success as hapticSuccess\}/);
    expect(inbox).toMatch(/import \{confirm, success as hapticSuccess\}/);
  });
});
