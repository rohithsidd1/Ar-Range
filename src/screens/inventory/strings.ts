/**
 * Copy for the inventory group — catalog, item detail, the create/request
 * form, Find, FindScan, History, the movement record and the three user
 * screens. One map, English, read off the `13 —*`, `14 —*`, `15 —*`,
 * `16 —*`, `17 —*`, `18 —*`, `19 —*`, `25 —*`, `26 —*` and `27 —*` frames of
 * `design/pages/06-staff-inventory.html` (renders:
 * `design/renders/step9/13-*.png` … `27-*.png`).
 *
 * DESIGN.md holds throughout: a staff caption is a number or a time, and a
 * separator is a comma or a second line — never a middle dot. The frames use
 * commas (`Arjun, 10:41`) and separate lines, so no value here is joined by one.
 */
export const invStrings = {
  /* ---- shared ----------------------------------------------------- */
  units: 'units',
  lines: (n: number) => `${n.toLocaleString('en-IN')} lines`,
  onHand: (n: number) => `${n.toLocaleString('en-IN')} on hand`,
  available: (n: number) => `${n.toLocaleString('en-IN')} available`,
  /** The unit word that sits beside a numeral, on its own line. */
  onHandWord: 'on hand',
  availableWord: 'available',
  actorTime: (actor: string, time: string) => `${actor}, ${time}`,
  retry: 'Tap to retry',
  synced: (clock: string) => `Synced ${clock}`,
  notSynced: 'Not synced yet',
  offlineTitle: 'No internet',
  scan: 'Scan',
  /** Header round buttons and the search field's scan affordance. */
  searchScan: 'Scan box',
  /** Barcode entry fields carry the glyph, never a word. */
  scanBarcode: 'Scan barcode',

  /* ---- `13 — List` and its states ---------------------------------- */
  catalog: 'Catalog',
  catalogSearch: 'Name or barcode',
  /** The three-way stock filter under the search field. */
  filterAll: 'All',
  filterIncoming: 'Incoming',
  filterNone: 'None',
  catalogEmptyTitle: 'No items yet',
  noMatchTitle: 'No match',
  requestItem: 'Request item',
  newItem: 'New item',
  itemGoneTitle: 'Item not found',
  itemGoneBody: 'It may not be in the catalog.',

  /* ---- `14 — Item detail` ------------------------------------------ */
  availableLabel: 'Available',
  reservedLabel: 'Reserved',
  incomingLabel: 'Incoming',
  onRacks: 'On racks',
  onHandLabel: 'On hand',
  perBox: (n: number) => `${n.toLocaleString('en-IN')} per box`,
  history: 'History',
  /** `+96 → C-03` — the movement title on the item's own history rows. */
  moveToRack: (qty: string, rack: string) => `${qty} → ${rack}`,
  itemHistoryEmpty: 'Nothing moved yet.',
  noRacksTitle: 'Not on any rack',
  noRacksBody: 'In the catalog, but nowhere shelved.',

  /* ---- `15 — New item` / `15 — Request item` ---------------------- */
  createItemTitle: 'New item',
  editItemTitle: 'Edit item',
  requestItemTitle: 'Request item',
  barcode: 'Barcode',
  name: 'Name',
  code: 'Code',
  perBoxField: 'Per box',
  photo: 'Photo',
  optional: 'Optional',
  createItem: 'Create item',
  saveItem: 'Save item',
  sendRequest: 'Send request',
  itemRequested: 'Sent. You will be told when it is approved.',
  /** `Goes to Priya` — the request banner above the fields. */
  goesTo: (who: string) => `Goes to ${who}`,
  yourManager: 'your manager',

  /* ---- `16 — Find` ------------------------------------------------- */
  find: 'Find',
  findSearch: 'Name or barcode',
  findStartTitle: 'Find an item',
  notInCatalogTitle: 'Not in catalog',
  onNoRackTitle: 'On no rack',
  arriving: 'Arriving',
  inProgress: 'In progress',
  done: 'Done',
  notAllowedTitle: 'Not allowed',
  notAllowedBody: 'Your role cannot open this.',

  /* ---- `17 — Scan` ------------------------------------------------- */
  scanTitle: 'Scan',
  scanHint: 'Point at a barcode',
  gunName: 'Gun',
  cameraName: 'Camera',
  gunHint: 'Press the trigger',
  cameraOffTitle: 'Camera is off',
  cameraOffBody: 'Allow it in Settings',
  openSettings: 'Open settings',
  useGun: 'Use gun',

  /* ---- `18 — List` and its states ---------------------------------- */
  historyTitle: 'History',
  historySearch: 'Item, rack or sheet',
  filterIn: 'In',
  filterOut: 'Out',
  filterAdjust: 'Adjust',
  today: 'Today',
  yesterday: 'Yesterday',
  noMovesTitle: 'No moves yet',
  searchingLoaded: 'Searching loaded rows only, scroll for more',
  loadingMore: 'Loading more…',

  /* ---- `19 — Adjust` / `19 — Stock in` ----------------------------- */
  before: 'Before',
  after: 'After',
  reason: 'Reason',
  adjustNotePrefix: 'Adjust: ',
  movementGoneTitle: 'Movement not found',
  movementGoneBody: 'It is not in the loaded rows.',

  /* ---- `25 — Users` and its states --------------------------------- */
  users: 'Users',
  usersSearch: 'Name',
  addUser: 'Add user',
  newUser: 'New user',
  rolePickers: 'Pickers',
  roleFloor: 'Floor',
  roleManagers: 'Managers',
  usersEmptyTitle: 'Only you so far',
  busy: 'Busy',
  free: 'Free',
  off: 'Off',
  people: (n: number) => `${n.toLocaleString('en-IN')} people`,
  /** The caption under a picker: the sheet they are working, else the role. */
  userBusyOn: (sheet: string) => `on ${sheet}`,

  /* ---- `26 — User detail` ------------------------------------------ */
  role: 'Role',
  roleAdmin: 'Admin',
  roleManager: 'Manager',
  rolePicker: 'Picker',
  sheets: 'Sheets',
  racksAndItems: 'Racks and items',
  admin: 'Admin',
  on: 'On',
  save: 'Save',
  resetPassword: 'Reset password',
  resetPasswordTitle: 'Reset password',
  tempPassword: 'Temporary password',
  passwordHint: 'At least 6 characters',
  passwordReset: 'Password reset.',
  /** Every permission row of `26 — User detail`, in the frame's order. */
  permCreateSheets: 'Create sheets',
  permAssign: 'Assign and take back',
  /**
   * The frame's third Sheets row reads `Cancel sheets`. The store folds
   * cancelling into `assign_sheet` ("Assign, reassign, cancel sheets"), so
   * there is no separate key to bind it to and this row carries `pick_sheet`
   * instead — the fourth distinct sheet permission.
   */
  permPick: 'Pick sheets',
  permResolve: 'Resolve problems',
  permCreateRacks: 'Create racks',
  permCreateItems: 'Create items',
  permAdjust: 'Adjust counts',
  permHistory: 'See history',
  permUsers: 'Manage users',
  adminLocked: 'Admin has everything',

  /* ---- `27 — New user` --------------------------------------------- */
  email: 'Email',
  createUser: 'Create user',
  userGoneTitle: 'User not found',
  userGoneBody: 'They may have been removed.',
  userCreated: 'User created.',
} as const;
