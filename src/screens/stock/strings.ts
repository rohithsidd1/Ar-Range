/**
 * Copy for Stock In, Stock Out and their sheets, in one map. English until
 * Step 10. Read off the `20 — *` and `21 — *` frames
 * (`design/renders/step8/20-*.png`, `21-*.png`).
 */
export const stockStrings = {
  /** Child header, caps by the `child` role. */
  in: 'Stock In',
  out: 'Stock Out',
  more: 'More',
  close: 'Close',
  /** Caption row. */
  saved: (t: string) => `Saved ${t}`,
  draftTag: 'Draft',
  needsPicker: 'Needs picker',
  newTag: 'New',
  /** Finder. */
  pointAtBarcode: 'Point at a barcode',
  paused: 'Paused',
  search: 'Search catalog',
  torch: 'Torch',
  /** Section titles and their meta. */
  lines: 'Lines',
  takeFrom: 'Take from',
  freePickers: 'Free pickers',
  /**
   * The way to the catalog, which `20 — Scanning` cannot show: the frame draws
   * the lines and no catalog, so nothing on it says how a second line is added.
   * The `+` capsule in the `Lines` heading and this row at the end of the list
   * are the same door.
   */
  addItem: 'Add item',
  addAnother: 'Add another item',
  addAnotherHint: 'or scan the next barcode',
  /** The catalog sheet's title, and the line under it. */
  addItemsTitle: 'Add items',
  ontoSheet: (meta: string) => `Onto ${meta}`,
  linesMeta: (n: number, units: number) =>
    `${n} ${n === 1 ? 'line' : 'lines'}, ${units.toLocaleString('en-IN')} units`,
  /** Bottom bar. */
  done: 'Done',
  leave: 'Leave',
  assign: (name: string) => `Assign ${name}`,
  /** Done, assign. */
  sheetReady: 'Sheet ready',
  /** Unknown barcode, Stock In. */
  newBarcode: 'New barcode',
  scanAgain: 'Scan again',
  requestItem: 'Request item',
  createItem: 'Create item',
  requested: 'Requested',
  unknownSays: (t: string) => `${t} is not in the catalog.`,
  /** Unknown barcode, Stock Out. */
  neverReceived: 'Never received',
  neverReceivedSays: (code: string) =>
    `${code} was never received. Items are not created on the way out.`,
  /** Draft resume sheet. */
  draftFound: 'Draft found',
  draftBody: (n: number, units: number) =>
    `${n} ${n === 1 ? 'line' : 'lines'}, ${units.toLocaleString('en-IN')} units`,
  continue: (number: string) => `Continue ${number}`,
  startNew: 'Start new',
  /** Overflow (⋯) menu. Round 3 #11. */
  overflowTitle: 'Options',
  cancelDraft: 'Cancel draft',
  /** Close sheet. */
  closeTitle: (number: string) => `Close ${number}`,
  reserved: 'Reserved',
  keepDraft: 'Keep draft',
  release: (units: number) => `Release ${units.toLocaleString('en-IN')} units`,
  draftKept: (number: string) => `Draft saved as ${number}. Finish it from Sheets.`,
  draftEmpty: 'Empty draft',
  draftCancelled: 'Draft cancelled',
  notCancelled: 'Not cancelled',
  /** Line editor. */
  addLine: (units: number, rack: string) => `Add ${units.toLocaleString('en-IN')} → ${rack}`,
  updateTo: (units: number) => `Update to ${units.toLocaleString('en-IN')}`,
  mergedTitle: 'Merged',
  mergedNow: (n: number) => `Now ${n.toLocaleString('en-IN')} on this line`,
  rack: 'Rack',
  noRacks: 'No racks match.',
  pickRack: 'Pick a rack',
  discard: 'Discard',
  units: 'units',
  boxes: 'boxes',
  box: 'box',
  /** Stock Out line editor. */
  reserve: (units: number) => `Reserve ${units.toLocaleString('en-IN')}`,
  available: 'available',
  onHand: (n: number) => `${n.toLocaleString('en-IN')} on hand`,
  reservedNow: 'Reserved now',
  maxHere: (n: number) => `Max ${n.toLocaleString('en-IN')} here`,
  pickAnother: 'Pick another rack',
  reservedOn: (number: string) => `Reserved on ${number}`,
  notOnAnyRack: 'Not on any rack',
  allReserved: 'All reserved',
  allReservedBody: (onHand: number, sheets: string[]) =>
    sheets.length > 0
      ? `All ${onHand.toLocaleString('en-IN')} units are already reserved on ${sheets.join(', ')}.`
      : `All ${onHand.toLocaleString('en-IN')} units are already reserved on other outward sheets.`,
  /** Permissions. */
  notAllowed: 'Not allowed',
  noSheets: 'You cannot create sheets.',
  /** Store refusals. */
  notAdded: 'Not added',
  notCreated: 'Not created',
  notOpened: 'Not opened',
  notRemoved: 'Not removed',
  notInSheet: 'That sheet is not an open inward sheet.',
  notOutSheet: 'That sheet is not an open outward sheet.',
  isOpen: (number: string) => `${number} is open. Assign a picker.`,
  removeTitle: 'Remove line?',
  removeLine: (name: string) => `${name} comes off this sheet.`,
  remove: 'Remove',
  cancel: 'Cancel',
  working: 'Working',
  /** Spoken feedback. */
  added: (units: number, name: string, rack: string, number: string) =>
    `Added ${units} × ${name} to ${rack} · ${number}`,
  reservedSpoken: (units: number, name: string, rack: string, number: string) =>
    `Reserved ${units} × ${name} on ${rack} · ${number}`,
  rackLabelIn: "That's a rack label. Scan a box.",
  rackLabelOut: "That's a rack label. Scan an item.",
} as const;

/**
 * Copy for the STOCK shell itself — the tab's root header and its sub-tab
 * row. It lives beside the Stock In / Out copy because the same tab owns
 * both, and because `8 — List` is the frame for the whole column.
 */
export const stockShellStrings = {
  /** The root header's title is the active sub-tab, never "Stock". */
  subTabs: {
    racks: 'Racks',
    catalog: 'Catalog',
    find: 'Find',
    history: 'History',
  } as Record<string, string>,
  /** The header caption, with its green dot. */
  live: 'Live',
  syncing: 'Syncing…',
  offline: 'Offline, tap to retry',
  /** Header round buttons, per sub-tab. */
  printLabels: 'Labels',
  newRack: 'New rack',
  newItem: 'New item',
  requestItem: 'Request item',
  /** `16 — Start` gives Find the scan glyph in the SEARCH FIELD, not a header
   *  disc: the header on every `16` frame carries no round button at all. */
  scanBox: 'Scan box',
} as const;
