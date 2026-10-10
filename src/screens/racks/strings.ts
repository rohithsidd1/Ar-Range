/**
 * Copy for the racks group — the list, the rack detail, the create/edit form,
 * the two label screens and the adjust panel. One map, English, read off the
 * `8 —*`, `9 —*`, `10 —*`, `11 —*`, `12 —*` and `28 —*` frames of
 * `design/pages/06-staff-inventory.html` (renders:
 * `design/renders/step9/`).
 *
 * Two rules from DESIGN.md hold throughout: a staff caption is only a number
 * or a time, and a separator is a comma or a second line — never a middle dot.
 */
export const racksStrings = {
  /* ---- `8 — List` and its three states ---------------------------- */
  title: 'Racks',
  search: 'Rack code',
  /** Zone group header, `Zone A`, and the zone word on the detail header. */
  zoneGroup: (name: string) => {
    const t = name.trim();
    return /^zone\b/i.test(t) ? t : `Zone ${t}`;
  },
  noZone: 'No zone',
  zoneCount: (n: number) => `${n} ${n === 1 ? 'rack' : 'racks'}`,
  items: (n: number) => `${n} items`,
  itemsUnit: 'items',
  noItems: 'No items',
  units: 'units',
  /** Tag words. The frames carry no counts in the tags — only the words. */
  reserved: 'Reserved',
  incoming: 'Incoming',
  emptyTitle: 'No racks yet',
  emptyAction: 'Create rack',
  noMatchTitle: 'No racks match',
  noMatchBody: 'Try another code, zone or note.',
  /** Header round buttons. */
  printLabels: 'Labels',
  newRack: 'New rack',
  offlineTitle: 'No internet',
  synced: (clock: string) => `Synced ${clock}`,
  notSynced: 'Not synced yet',
  retry: 'Tap to retry',

  /* ---- `9 — Rack detail` ------------------------------------------ */
  updated: (clock: string) => `Updated ${clock}`,
  labelLabel: 'Label',
  editRack: 'Edit rack',
  onHand: 'On hand',
  itemsLabel: 'Items',
  reservedLabel: 'Reserved',
  incomingLabel: 'Incoming',
  contents: 'Contents',
  recentMoves: 'Recent moves',
  available: 'available',
  stockIn: 'Stock in',
  stockOut: 'Stock out',
  /** The stock pill in the inverted header. */
  unitPill: (n: number) => `${n.toLocaleString('en-IN')} units`,
  rackGoneTitle: 'That rack is gone',
  rackGoneBody: 'It may have been archived.',
  nothingOnRack: 'Nothing on this rack yet',
  nothingMoved: 'Nothing moved here yet',

  /* ---- Set fill sheet -------------------------------------------- */
  setFill: (code: string) => `Set fill ${code}`,
  fillWords: ['Empty', 'Low', 'Half', 'High', 'Full'],
  fillSet: (word: string) => `Fill set to ${word}.`,

  /* ---- `28 — Adjust stock` ---------------------------------------- */
  adjust: (code: string) => `Adjust ${code}`,
  newCount: 'New count',
  reason: 'Reason',
  reasonPlaceholder: 'Why is the count wrong?',
  required: 'Required',
  adjustConsequence: (from: number, to: number) =>
    `${from.toLocaleString('en-IN')} → ${to.toLocaleString('en-IN')} units`,
  adjustAvailable: (n: number) => `Available ${n.toLocaleString('en-IN')}`,
  confirmAdjust: (n: number) => `Confirm ${n > 0 ? '+' : '−'}${Math.abs(n).toLocaleString('en-IN')}`,
  adjustedTo: (n: number) => `Adjusted to ${n.toLocaleString('en-IN')}.`,

  /* ---- `10 — New rack` / `10 — Edit` ----------------------------- */
  newRackTitle: 'New rack',
  rackCode: 'Rack code',
  zone: 'Zone',
  note: 'Note',
  optional: 'Optional',
  createRack: 'Create rack',
  save: 'Save',
  codeTaken: (code: string) => `${code} exists`,
  archiveSection: 'Archive',
  archiveRack: 'Archive rack',
  archiveTitle: (code: string) => `Archive ${code}`,
  rackNotEmpty: 'Rack not empty',
  keep: 'Keep',
  archived: (code: string) => `${code} archived.`,
  pickZone: 'Pick a zone',

  /* ---- `11 — Label` / `11 — New code` ---------------------------- */
  size: 'Size',
  sizeValue: 'A6 or 4 per A4',
  print: 'Print',
  savePdf: 'Save PDF',
  newCodeTitle: (code: string) => `New code for ${code}`,
  newCode: 'New code',
  oldLabelStops: 'Old label stops working',
  cancel: 'Cancel',
  newCodeDone: (code: string) => `New label code for ${code}.`,
  labelFailed: 'Label failed',
  labelFailedBody: 'Could not share the label.',

  /* ---- `12 — All labels` ----------------------------------------- */
  labelsTitle: 'Labels',
  labelsCount: 'labels',
  /** The zone chips' own "no filter" chip. */
  allZones: 'All',
  pagesLabel: 'Pages',
  pagesUnit: 'A4',
  pageOf: (page: number, pages: number) => `Page ${page} of ${pages}`,
  pages: (n: number) => `${n} ${n === 1 ? 'page' : 'pages'}`,
  noRacksToPrint: 'No racks to print',
  noRacksToPrintBody: 'Archived racks are skipped. Create a rack to print its label.',
  /**
   * A zone chip that filters down to nothing is a DIFFERENT empty state from a
   * godown with no racks at all, and it used to show the same one — "Archived
   * racks are skipped. Create a rack…", which is nonsense when the zone is
   * simply empty and there is nothing to create. It also left the page count
   * reading "Page 1 of 1" for a filter that had removed everything.
   */
  noRacksInZone: (zone: string) => `Nothing in ${zone}`,
  noRacksInZoneBody: (zone: string) =>
    `No unarchived racks in ${zone}. Pick another zone, or All.`,
  labelsFailed: 'Labels failed',
  labelsFailedBody: 'Could not generate labels.',
} as const;
