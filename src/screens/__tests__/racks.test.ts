import fs from 'fs';
import path from 'path';

/**
 * STEP 9a — RACKS, RACK DETAIL, LABELS, ADJUST.
 *
 * `design/pages/06-staff-inventory.html` owns screens 8–12 and the rack half
 * of 19; renders: `design/renders/step9/`. Like the other screen suites these
 * screens cannot be rendered in jest (store, theme, lucide), so what is
 * asserted here is exactly what source can show: the group a row belongs to,
 * the floor a control refuses to cross, and the frame each string comes from.
 */

const read = (f: string): string =>
  fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

/** The token layer sits above `src/screens`, so it needs its own path. */
const readTokens = (f: string): string =>
  fs.readFileSync(path.join(__dirname, '..', '..', f), 'utf8');

const racks = read('RacksScreen.tsx');
const detail = read('RackDetailScreen.tsx');
const create = read('CreateRackScreen.tsx');
const edit = read('EditRackScreen.tsx');
const qr = read('RackQrScreen.tsx');
const labels = read('LabelsPdfScreen.tsx');
const shell = read('StockScreen.tsx');
const cards = read('racks/RackCards.tsx');
const parts = read('racks/RackParts.tsx');
const panel = read('racks/AdjustPanel.tsx');
const fill = read('racks/SetFillSheet.tsx');
const strings = read('racks/strings.ts');

describe('Racks — `8 — List`', () => {
  it('groups the rows by zone, under a header carrying the group count', () => {
    expect(racks).toMatch(/const byZone = new Map<string, Rack\[\]>\(\);/);
    expect(racks).toMatch(/byZone\.set\(zone, \[r\]\)/);
    expect(racks).toMatch(
      /<SectionHeader\s+row\s+title=\{section\.title\}\s+meta=\{s\.zoneCount\(section\.data\.length\)\}/,
    );
    // Sorted, so a zone never shuffles between refreshes.
    expect(racks).toMatch(/\.sort\(\(a, b\) => a\[0\]\.localeCompare\(b\[0\]\)\)/);
  });

  it('reads the unit total from the store and its colour from the count', () => {
    expect(racks).toMatch(/units=\{app\.rackUnits\(item\.code\)\}/);
    // A full rack is a red gauge but an ink number, so the tone is not the
    // level alone: 0 is red, Low is amber, everything else is ink.
    expect(cards).toMatch(
      /units <= 0 \? 'bad' : level === 1 \? 'warn' : 'primary'/,
    );
    expect(cards).toMatch(/const tone = rackUnitTone\(units, level\);/);
  });

  it('tags a row reserved and incoming, with the words and not the counts', () => {
    expect(cards).toMatch(/reserved > 0 \? <Pill text=\{s\.reserved\} tone="warn" \/>/);
    expect(cards).toMatch(/incoming > 0 \? <Pill text=\{s\.incoming\} tone="in" \/>/);
  });

  it('draws the frame\'s four states off one condition', () => {
    // `8 — Empty` has no search field; Loading and No internet keep it.
    expect(racks).toMatch(/const noRows = rows\.length === 0;/);
    expect(racks).toMatch(/if \(noRows && live\.failed\)/);
    expect(racks).toMatch(/if \(noRows && live\.busy\)/);
    expect(racks).toMatch(/if \(noRows\)/);
    expect(racks).toMatch(/<RackSkeletonCard key=\{i\} \/>/);
    expect(racks).toMatch(/<OfflineState/);
    // The create pill only appears on the true empty state, and only for a
    // manager who may create.
    expect(racks).toMatch(/!q && app\.can\('create_rack'\)/);
    expect(racks).toMatch(/onPress: \(\) => go\('CreateRack'\)/);
  });

  it('keeps its copy in the strings map', () => {
    expect(strings).toMatch(/export const racksStrings = \{/);
    expect(strings).toMatch(/search: 'Rack code'/);
    expect(strings).toMatch(/emptyTitle: 'No racks yet'/);
    expect(strings).toMatch(/emptyAction: 'Create rack'/);
    expect(strings).toMatch(/\/\^zone\\b\/i\.test\(t\) \? t : `Zone \$\{t\}`/);
    expect(strings).toMatch(/zoneCount: \(n: number\) => `\$\{n\} \$\{n === 1 \? 'rack' : 'racks'\}`/);
    // No middle-dot separators anywhere in the group.
    expect(strings).not.toMatch(/[a-zA-Z0-9)] · [a-zA-Z0-9(]/);
  });
});

describe('Stock shell — the sub-tabs belong to the parent', () => {
  it('titles the header with the active sub-tab, not "Stock"', () => {
    expect(shell).toMatch(/const title = SUB_TABS\.find\(t => t\.key === tab\)\?\.label/);
    // Round 12: the header is passed into `Screen`'s `header` slot, and it
    // carries the live caption the shell would otherwise have built.
    expect(shell).toMatch(/<Screen[\s\S]*?header=\{[\s\S]*?<AppHeader[\s\S]*?title=\{title\}/);
    expect(shell).toMatch(/syncState=\{syncState\}/);
    expect(shell).toMatch(/actions=\{actions\}/);
  });

  it('gives Racks the printer and the filled plus the frame draws', () => {
    expect(shell).toMatch(/icon: 'printer',\s+label: s\.printLabels,\s+onPress: \(\) => go\('RackLabels'\)/);
    expect(shell).toMatch(/onPress: \(\) => go\('CreateRack'\),\s+filled: true/);
    expect(shell).toMatch(/app\.can\('create_rack'\)/);
  });

  it('splits the sub-tab row into equal chips, as the frame does', () => {
    // `8 — List` gives each of Racks/Catalog/Find/History an equal share.
    expect(shell).toMatch(/<ChipRow\s+equal/);
  });

  it('renders the list itself without its own header', () => {
    // The frame draws one header for the whole column, so the sub-screen must
    // not draw a second.
    expect(racks).not.toMatch(/AppHeader/);
    // Round 13: `embedded`, so the child contributes only its body — no second
    // root, background, bottom clearance or system-bar declaration.
    expect(shell).toMatch(/<RacksScreen embedded \/>/);
  });
});

describe('Rack detail — `9 — Rack detail`', () => {
  it('draws the inverted header the frame draws', () => {
    expect(detail).toMatch(/variant="inverted"/);
    expect(detail).toMatch(/tags=\{\[rack\.zone \? s\.zoneGroup\(rack\.zone\) : s\.noZone\]\}/);
    expect(detail).toMatch(/tagTones=\{\['outline'\]\}/);
    expect(detail).toMatch(/metaIcon="clock"/);
    expect(detail).toMatch(/trailing=\{s\.unitPill\(app\.rackUnits\(code\)\)\}/);
  });

  it('puts the QR and the pencil in the header, and the two flows in the bar', () => {
    expect(detail).toMatch(/icon: 'qr-code', label: s\.labelLabel, onPress: \(\) => go\('RackQr', \{code\}\)/);
    expect(detail).toMatch(/icon: 'pencil' as const, label: s\.editRack, onPress: \(\) => go\('EditRack', \{code\}\)/);
    // `9 — Rack detail` draws both pills in monochrome: Stock out outlined,
    // Stock in solid ink. No blue, no red.
    expect(detail).toMatch(/label=\{s\.stockOut\}[\s\S]*?variant="outline"/);
    expect(detail).toMatch(/label=\{s\.stockIn\}/);
    expect(detail).not.toMatch(/tone="accent"/);
    expect(detail).toMatch(/app\.can\('create_sheet'\)/);
    // ...and that bar is FIXED: it is `Screen`'s footer, not a child of the body.
    // It scrolled away under the move history otherwise, and these two flows are
    // the reason the screen exists.
    expect(detail).toMatch(
      /<Screen keyboard bodyBottom=\{space\.x0\} footer=\{actionBar\} header=\{headerNode\}>/,
    );
    expect(detail).toMatch(/const actionBar = app\.can\('create_sheet'\) \? \(/);
    // The permission gate moves with the bar: a viewer with no `create_sheet` gets
    // `footer={undefined}`, which renders nothing — as the in-flow `null` did.
    expect(detail).toMatch(/<\/BottomBar>\n  \) : null;/);
    expect(detail.match(/<BottomBar>/g)).toHaveLength(1);
  });

  it('reads the three summary columns from the rack itself', () => {
    expect(detail).toMatch(/label: s\.itemsLabel,[\s\S]*?value: itemCount\.toLocaleString\('en-IN'\)/);
    expect(detail).toMatch(/label: s\.reservedLabel,[\s\S]*?value: reserved\.toLocaleString\('en-IN'\)/);
    expect(detail).toMatch(/label: s\.incomingLabel,[\s\S]*?value: incoming\.toLocaleString\('en-IN'\)/);
  });

  it('colours a contents count by what is actually available', () => {
    // Red at nothing, amber under a quarter on hand, green otherwise — and
    // the word `available` always travels with the number.
    expect(parts).toMatch(
      /line\.available <= 0 \? 'bad' : line\.available \* 4 < line\.onHand \? 'warn' : 'ok'/,
    );
    expect(parts).toMatch(/unit=\{s\.available\}/);
  });

  it('opens the set-fill sheet from the header gauge', () => {
    expect(detail).toMatch(/onPress=\{canEdit \? \(\) => setFillOpen\(true\) : undefined\}/);
    expect(detail).toMatch(/<SetFillSheet rack=\{rack\} onClose=\{\(\) => setFillOpen\(false\)\} \/>/);
    // `setRackFill` stays behind `edit_rack`.
    expect(detail).toMatch(/const canEdit = app\.can\('edit_rack'\);/);
    expect(fill).toMatch(/app\.setRackFill\(\{rack: rack\.id, level\}\)/);
    // Five levels, and no other.
    expect(strings).toMatch(
      /fillWords: \['Empty', 'Low', 'Half', 'High', 'Full'\]/,
    );
    expect(fill).toMatch(/s\.fillWords\.map/);
  });

  it('never abbreviates the unit pill', () => {
    expect(strings).toMatch(/unitPill: \(n: number\) => `\$\{n\.toLocaleString\('en-IN'\)\} units`/);
  });
});

describe('Adjust — `28 — Adjust stock`', () => {
  it('cannot count below what the line has promised', () => {
    // The frame's floor is the reserved figure; going under it would un-promise
    // stock an outward sheet is already holding.
    expect(panel).toMatch(/disabled=\{qty \+ step < target\.reserved\}/);
    expect(panel).toMatch(/onPress=\{\(\) => setQty\(Math\.max\(target\.reserved, qty \+ step\)\)\}/);
    expect(panel).toMatch(/<StatPair[\s\S]*?right=\{\{label: s\.reservedLabel, value: target\.reserved, tone: 'warn'\}\}/);
  });

  it('writes through adjustStock, with a reason and a said consequence', () => {
    expect(panel).toMatch(/app\.adjustStock\(\{\s+rack: target\.rackId,\s+sku: target\.skuId,\s+newQty: qty,\s+reason: reason\.trim\(\),/);
    expect(panel).toMatch(/const reasonOk = reason\.trim\(\)\.length >= 3;/);
    expect(panel).toMatch(/disabled=\{!changed \|\| !reasonOk\}/);
    expect(panel).toMatch(/s\.adjustConsequence\(target\.onHand, qty\)/);
    expect(strings).toMatch(/confirmAdjust: \(n: number\)/);
  });

  it('is gated on the permission that owns the write', () => {
    expect(detail).toMatch(/const canAdjust = app\.can\('undo_any'\);/);
    expect(detail).toMatch(/onPressCount=\{\s+canAdjust/);
  });

  it('offers the four keys the frame draws, and no others', () => {
    expect(panel).toMatch(/const STEPS = \[-10, -1, 1, 10\] as const;/);
  });
});

describe('New / edit rack — `10 — New rack`, `10 — Edit`', () => {
  it('reddens the code field itself when the code is taken', () => {
    expect(create).toMatch(
      /error \|\| \(trimmed && app\.racks\.some\(r => r\.code === trimmed\)\s+\? s\.codeTaken\(trimmed\)\s+: undefined\)/,
    );
    expect(strings).toMatch(/codeTaken: \(code: string\) => `\$\{code\} exists`/);
    // The frame offers a create only with a usable code.
    expect(create).toMatch(/disabled=\{!trimmed \|\| !!codeError\}/);
  });

  it('keeps the code fixed when editing', () => {
    expect(edit).toMatch(/<RackCodeField value=\{rack\.code\} onChange=\{\(\) => \{\}\} editable=\{false\} \/>/);
  });

  it('shows Archive only to a manager who may archive', () => {
    expect(edit).toMatch(/\{app\.can\('archive_rack'\) \? \(/);
    expect(edit).toMatch(/<SectionHeader row top=\{space\.x2\} title=\{s\.archiveSection\} \/>/);
    expect(edit).toMatch(/label=\{s\.archiveRack\}[\s\S]*?variant="destructive"/);
  });

  it('refuses to archive a rack that still holds stock, and says how much', () => {
    expect(edit).toMatch(/const empty = units <= 0;/);
    expect(edit).toMatch(/if \(archiveBusy \|\| !empty\) return;/);
    expect(edit).toMatch(/disabled=\{!empty\}/);
    expect(edit).toMatch(/text=\{s\.rackNotEmpty\}\s+sub=\{s\.unitPill\(units\)\}/);
    // The write itself is unchanged.
    expect(edit).toMatch(/app\.archiveRack\(rack\.code\)/);
  });

  it('routes both forms at the frame\'s CTA', () => {
    expect(create).toMatch(/label=\{s\.createRack\}/);
    // ...and that CTA is FIXED: the create form's bar is in `Screen`'s `footer`
    // slot, not in the scroll. It used to sit under the note field with its
    // hairline cutting that field's bottom border, and the form carried a 24 pad
    // underneath purely to clear it.
    expect(create).toMatch(/<Screen[\s\S]*?bodyBottom=\{space\.x0\}[\s\S]*?footer=\{actionBar\}/);
    expect(create.match(/<BottomBar>/g)).toHaveLength(1);
    expect(create).not.toMatch(/form: \{paddingBottom/);
    expect(create).toMatch(/go\('RackQr', \{code: trimmed\.toUpperCase\(\)\}\)/);
    expect(edit).toMatch(/label=\{s\.save\}/);
    expect(edit).toMatch(/app\.updateRack\(rack\.code, zone, note\)/);
  });
});

describe('Labels — `11 — Label`, `12 — All labels`', () => {
  it('previews the label at the size the frame draws', () => {
    // 320 x 213, 22 of padding, a 128 QR, and the code at 41 pt.
    expect(qr).toMatch(/<RackLabel[\s\S]*?token=\{rack\.qrToken\}/);
    const label = read('racks/RackLabel.tsx');
    expect(label).toMatch(/width: slots\.labelW,\s+height: slots\.labelH,\s+padding: slots\.labelPad/);
    expect(label).toMatch(/size=\{slots\.labelQr\}/);
    // `labelCode`, the 41 pt PRINTED size. `code` is the UI role (13 pt in the
    // rack capsule) and the two were one name until every capsule in the app
    // rendered its rack code at label size — see `LABEL_ROLES`.
    expect(label).toMatch(/<T v="labelCode"/);
    expect(label).not.toMatch(/<T v="code"/);
    expect(readTokens('theme/tokens.ts')).toMatch(
      /labelCode: \{size: 41, lineHeight: 41, weight: 'semibold'\}/,
    );
  });

  it('offers print and save as the frame\'s two pills', () => {
    expect(qr).toMatch(/label=\{s\.print\}[\s\S]*?variant="outline"/);
    expect(qr).toMatch(/label=\{s\.savePdf\}/);
    // Both write the same PDF; only the intent differs.
    expect(qr).toMatch(/onPress=\{\(\) => void share\(\)\}/);
  });

  it('asks before it rotates the QR, because the old label dies', () => {
    expect(qr).toMatch(/label: s\.newCode,\s+onPress: \(\) => setRotateOpen\(true\)/);
    expect(qr).toMatch(/<Banner tone="bad" text=\{s\.oldLabelStops\} \/>/);
    expect(qr).toMatch(/app\.rotateRackQr\(\{rack: rack\.id\}\)/);
    expect(strings).toMatch(/oldLabelStops: 'Old label stops working'/);
  });

  it('counts the labels and the pages, and previews every page', () => {
    expect(labels).toMatch(/const PER_PAGE = 6;/);
    expect(labels).toMatch(/const pages = Math\.max\(1, Math\.ceil\(active\.length \/ PER_PAGE\)\);/);
    // REVERSED from "previews only page one". That version showed six tiles under
    // a heading that read "Page 1 of 3": the other pages were in the PDF and
    // nowhere on the screen, with nothing to swipe, scroll to or tap. The frame
    // only ever had six labels, so its single page could not show the gap; a
    // godown with three dozen racks could not ship this.
    expect(labels).not.toMatch(/const preview = active\.slice\(0, PER_PAGE\);/);
    expect(labels).toMatch(/for \(let i = 0; i < active\.length; i \+= PER_PAGE\)/);
    expect(labels).toMatch(/rows\.push\(active\.slice\(i, i \+ PER_PAGE\)\);/);
    expect(labels).toMatch(/label: s\.labelsTitle,[\s\S]*?unit: s\.labelsCount/);
    expect(labels).toMatch(/label: s\.pagesLabel,[\s\S]*?unit: s\.pagesUnit/);
    // Six to an A4 page: two across, three down.
    expect(labels).toMatch(/flexWrap: 'wrap' as const,[\s\S]*?gap: space\.x3/);
  });

  it('skips archived racks, and prints nothing at all when there are none', () => {
    expect(labels).toMatch(/\.filter\(r => !r\.archivedAt\)/);
    expect(labels).toMatch(/disabled=\{active\.length === 0\}/);
    // ...and the empty state says WHICH emptiness: a zone chip that filters to
    // nothing is not a godown with no racks, and "create a rack to print its
    // label" is nonsense there.
    expect(labels).toMatch(/zone === 'all' \? s\.noRacksToPrint : s\.noRacksInZone\(zoneLabel\)/);
    expect(labels).toMatch(/zone === 'all' \? s\.noRacksToPrintBody : s\.noRacksInZoneBody\(zoneLabel\)/);
    // The PDF itself is still written by media/labels.ts.
    expect(labels).toMatch(/generateAndShareLabelSheet\(/);
  });

  it('carries the page count on the button, as a second line', () => {
    expect(labels).toMatch(/secondLine=\{s\.pages\(pages\)\}/);
    expect(strings).toMatch(/pages: \(n: number\) => `\$\{n\} \$\{n === 1 \? 'page' : 'pages'\}`/);
  });
});

describe('the group never writes text outside <T>', () => {
  it('imports no raw Text from react-native', () => {
    for (const file of [racks, detail, create, edit, qr, labels, cards, parts, panel]) {
      expect(file).not.toMatch(/\bText\b(?=[,\s}])/);
    }
  });

  it('keeps the frame\'s words rather than a paraphrase of them', () => {
    // The tags are the design's vocabulary, so the list carries the words the
    // frames print and nothing invented beside them.
    expect(strings).toMatch(/reserved: 'Reserved'/);
    expect(strings).toMatch(/incoming: 'Incoming'/);
    expect(strings).toMatch(/sizeValue: 'A6 or 4 per A4'/);
  });
});