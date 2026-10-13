import type {CountMode, Lang} from './persist';

export type ActionResult = {
  error: string | null;
  code?: string | null;
  params?: Record<string, string | number | null | undefined>;
};

export type Permission =
  | 'stock_in'
  | 'stock_out'
  | 'find_stock'
  | 'view_history'
  | 'create_sku'
  | 'edit_sku'
  | 'create_rack'
  | 'edit_rack'
  | 'archive_rack'
  | 'undo_own'
  | 'undo_any'
  | 'manage_users'
  | 'manage_permissions'
  | 'create_sheet'
  | 'assign_sheet'
  | 'pick_sheet'
  | 'confirm_receipt'
  | 'approve_catalog'
  | 'resolve_issue'
  | 'request_catalog'
  | 'request_rack'
  | 'allocate_rack';

export type RoleTemplate =
  | 'Admin'
  | 'Manager'
  | 'FloorManager'
  | 'Picker'
  | 'Custom'
  | 'Supervisor'
  | 'Floor';

export const ROLE_LABEL: Record<RoleTemplate, string> = {
  Admin: 'Admin',
  Manager: 'Manager',
  FloorManager: 'Floor Manager',
  Picker: 'Picker',
  Custom: 'Custom',
  Supervisor: 'Supervisor',
  Floor: 'Floor',
};

export type MoveType = 'in' | 'out' | 'adjust' | 'backlog_in' | 'backlog_out';

export interface User {
  id: string;
  name: string;
  email: string;
  template: RoleTemplate;
  active: boolean;
  last: string;
  perms: Record<Permission, boolean>;
}

export interface Rack {
  id: string;
  code: string;
  zone: string;
  note: string;
  fillLevel: 0 | 1 | 2 | 3 | 4;
  qrToken: string;
  fillUpdatedAt: string | null;
  archivedAt: string | null;
}

export interface Sku {
  id: string;
  barcode: string;
  code: string;
  name: string;
  pack: number;
  imagePath: string | null;
}

export interface StockCell {
  onHand: number;
  reserved: number;
  available: number;
  incoming: number;
}

export type StockMap = Record<string, Record<string, StockCell>>;

export interface Movement {
  id: number;
  type: MoveType;
  name: string;
  barcode: string;
  rack: string;
  qty: number;
  before: number;
  after: number;
  actor: string;
  time: string;
  day: string;
  box: boolean;
  sheetId: string | null;
  sheetNumber: string | null;
  note: string;
  createdAt: string;
}

export type SheetType = 'in' | 'out';

export type SheetStatus =
  | 'draft'
  | 'open'
  | 'assigned'
  | 'in_progress'
  | 'picked'
  | 'completed'
  | 'cancelled';

export type LineStatus = 'pending' | 'done' | 'escalated' | 'cancelled' | 'backlogged';

export type IssueKind =
  | 'rack_full'
  | 'short_stock'
  | 'wrong_item'
  | 'damaged'
  | 'other';

export type IssueStatus = 'open' | 'resolved';

export type IssueResolution =
  | 'accepted_count'
  | 'rack_changed'
  | 'sent_back'
  | 'dismissed'
  | 'to_backlog';

export type RequestStatus = 'pending' | 'approved' | 'rejected';

export type RackRequestScope = 'one_time' | 'permanent';

export type RackRequestStatus = 'pending' | 'approved' | 'rejected';

export interface RackRequest {
  id: string;
  sheetId: string | null;
  skuId: string;
  skuName: string;
  proposedRackId: string | null;
  scope: RackRequestScope;
  reason: string;
  requesterName: string;
  status: RackRequestStatus;
  createdAt: string;
}

export type BacklogStatus = 'awaiting_desk' | 'held' | 'reissued' | 'written_off';

export interface BacklogItem {
  id: string;
  skuId: string;
  skuName: string;
  barcode: string;
  qtyUnits: number;
  sourceSheetId: string;
  sourceSheetNumber: string;
  sourceLineId: string;
  issueId: string | null;
  status: BacklogStatus;
  receivedBy: string | null;
  receivedByName: string | null;
  receivedAt: string | null;
  /** Picker who tapped "kept at the desk" — a claim, not the receipt. */
  keptBy: string | null;
  keptByName: string | null;
  keptAt: string | null;
  writtenOffBy: string | null;
  writtenOffAt: string | null;
  writeOffReason: string | null;
  note: string;
  createdAt: string;
  remaining: number;
}

export type NotificationKind =
  | 'sheet_assigned'
  | 'sheet_reassigned'
  | 'sheet_cancelled'
  | 'sheet_completed'
  | 'sheet_picked'
  | 'line_escalated'
  | 'issue_resolved'
  | 'catalog_request'
  | 'catalog_approved'
  | 'catalog_rejected'
  | 'rack_request'
  | 'rack_request_approved'
  | 'rack_request_rejected'
  | 'line_backlogged'
  | 'backlog_received'
  | 'backlog_reissued';

export interface SheetLine {
  id: string;
  sheetId: string;
  position: number;
  skuId: string;
  skuCode: string;
  skuName: string;
  barcode: string;
  rackId: string;
  rackCode: string;
  qtyUnits: number;
  packMode: boolean;
  packQty: number;
  boxCount: number | null;
  status: LineStatus;
  pickedQty: number | null;
  confirmedAt: string | null;
  confirmedBy: string | null;
  movementId: number | null;
  replacedByLineId: string | null;
  backlogItemId: string | null;
  /** Mixed-parcel grouping. Null = single box scanned alone. */
  parcelId: string | null;
  parcelExpected: number | null;
  parcelSealed: boolean;
}

export interface Sheet {
  id: string;
  type: SheetType;
  number: string;
  status: SheetStatus;
  createdBy: string;
  createdByName: string;
  assignedTo: string | null;
  assignedToName: string | null;
  assignedAt: string | null;
  startedAt: string | null;
  pickedAt: string | null;
  completedAt: string | null;
  completedBy: string | null;
  completedByName: string | null;
  cancelledAt: string | null;
  cancelledBy: string | null;
  cancelledByName: string | null;
  cancelReason: string | null;
  note: string;
  createdAt: string;
  updatedAt: string;
  lines: SheetLine[];
}

export type SheetEventKind =
  | 'created'
  | 'line_added'
  | 'line_removed'
  | 'opened'
  | 'assigned'
  | 'reassigned'
  | 'line_confirmed'
  | 'line_escalated'
  | 'issue_resolved'
  | 'line_cancelled'
  | 'picked'
  | 'completed'
  | 'cancelled'
  | 'line_backlogged'
  | 'backlog_received'
  | 'backlog_kept_at_desk'
  | 'line_from_backlog';

export interface SheetEvent {
  id: number;
  kind: SheetEventKind;
  actorName: string;
  payload: Record<string, unknown>;
  createdAt: string;
}

export interface SheetDerived {
  totalLines: number;
  doneLines: number;
  remainingLines: number;
  totalUnits: number;
  firstRackCode: string;
}

export interface SheetIssue {
  id: string;
  sheetId: string;
  lineId: string;
  raisedBy: string;
  raisedByName: string;
  kind: IssueKind;
  note: string;
  voicePath: string | null;
  countedQty: number | null;
  status: IssueStatus;
  resolution: IssueResolution | null;
  resolvedBy: string | null;
  resolvedAt: string | null;
  resolutionNote: string;
  createdAt: string;
}

export interface CatalogRequest {
  id: string;
  requestedBy: string;
  requestedByName: string;
  barcode: string;
  name: string;
  skuCode: string;
  packQty: number;
  note: string;
  status: RequestStatus;
  reviewedBy: string | null;
  reviewedAt: string | null;
  rejectReason: string | null;
  createdSkuId: string | null;
  createdAt: string;
}

export interface AppNotification {
  id: number;
  kind: NotificationKind;
  params: Record<string, string | number | null | undefined>;
  sheetId: string | null;
  lineId: string | null;
  issueId: string | null;
  requestId: string | null;
  readAt: string | null;
  createdAt: string;
}

export interface PickerStatus {
  userId: string;
  name: string;
  activeSheetId: string | null;
  activeSheetNumber: string | null;
}

export interface Banner {
  title: string;
  text: string;
}

export interface SheetAction {
  label: string;
  kind: 'accent' | 'plain';
  onPress: () => void;
}

export interface ActionSheet {
  title: string;
  body: string;
  actions: SheetAction[];
}

export interface AppStore {
  ready: boolean;
  godownName: string;
  godownId: string | null;
  meId: string | null;
  users: User[];
  racks: Rack[];
  skus: Sku[];
  skuRacks: Record<string, Rack[]>;
  rackOverrides: Record<string, Record<string, Rack[]>>;
  stock: StockMap;
  movements: Movement[];
  sheets: Sheet[];
  issues: SheetIssue[];
  requests: CatalogRequest[];
  rackRequests: RackRequest[];
  backlog: BacklogItem[];
  notifications: AppNotification[];
  pickers: PickerStatus[];
  incomingUnits: number;
  reservedUnits: number;
  atDeskUnits: number;
  unreadCount: number;
  banner: Banner | null;
  actionSheet: ActionSheet | null;
  toast: string | null;
  audit: string;
  lastUsedRack: string;
  setLastUsedRack: (code: string) => void;
  countMode: CountMode;
  setCountMode: (mode: CountMode) => void;
  lang: Lang;
  setLang: (lang: Lang) => Promise<string | null>;
  me: User | null;
  can: (p: Permission) => boolean;
  cloudBusy: boolean;
  cloudSyncedAt: number | null;
  cloudError: string | null;
  sessionExpired: boolean;
  accountDisabled: boolean;
  minVersion: string;
  configNotice: string;
  refreshCloud: () => Promise<string | null>;
  refreshSheets: (opts?: {full?: boolean}) => Promise<string | null>;
  liveSummary: () => string;
  login: (email: string, password: string) => Promise<string | null>;
  logout: () => Promise<void>;
  setGodownName: (name: string) => Promise<string | null>;
  qty: (rack: string, code: string) => StockCell;
  rackUnits: (code: string) => number;
  rackSkus: (code: string) => number;
  totalOf: (code: string) => number;
  racksWith: (code: string) => Rack[];
  skuByCode: (code: string) => Sku | undefined;
  skuByBar: (barcode: string) => Sku | undefined;
  sheetById: (id: string) => Sheet | undefined;
  linesFor: (sheet: Sheet) => Sheet['lines'];
  derived: (sheet: Sheet) => SheetDerived;
  activeSheets: () => Sheet[];
  recentSheets: () => Sheet[];
  myDrafts: () => Sheet[];
  myActiveSheet: () => Sheet | null;
  freePickers: () => PickerStatus[];
  openIssues: () => SheetIssue[];
  pendingRequests: () => CatalogRequest[];
  pendingRackRequests: () => RackRequest[];
  awaitingDesk: () => BacklogItem[];
  heldItems: () => BacklogItem[];
  remainingOf: (item: BacklogItem) => number;
  isPickerOnly: () => boolean;
  availableOn: (rackCode: string, skuCode: string) => number;
  racksHolding: (skuCode: string) => Rack[];
  rackFillColor: (level: number) => 'green' | 'orange' | 'red';
  racksFor: (skuId: string) => Rack[];
  isLinked: (skuId: string, rackId: string) => boolean;
  overridesFor: (sheetId: string) => Record<string, Rack[]>;
  setBanner: (b: Banner | null) => void;
  setActionSheet: (s: ActionSheet | null) => void;
  say: (t: string) => void;
  addRack: (code: string, zone: string, note: string) => Promise<string | null>;
  updateRack: (code: string, zone: string, note: string) => Promise<string | null>;
  archiveRack: (code: string) => Promise<string | null>;
  addUser: (
    name: string,
    email: string,
    password: string,
    template: RoleTemplate,
  ) => Promise<string | null>;
  setUserActive: (userId: string, active: boolean) => Promise<string | null>;
  resetPassword: (userId: string, password: string) => Promise<string | null>;
  addSku: (input: {
    barcode: string;
    name: string;
    code: string;
    pack: number;
    applyScan?: boolean;
    racks?: string[];
  }) => Promise<string | null>;
  updateSku: (input: {
    id: string;
    name: string;
    pack: number;
  }) => Promise<string | null>;
  applyTemplate: (userId: string, template: RoleTemplate) => Promise<string | null>;
  togglePerm: (userId: string, key: Permission) => Promise<string | null>;
  createSheet: (input: {type: SheetType; note?: string}) => Promise<{id: string; number: string} | {error: string}>;
  addSheetLine: (input: {
    sheet: string;
    sku: string;
    rack: string;
    qtyUnits: number;
    packMode: boolean;
    packQty: number;
    boxCount: number | null;
  }) => Promise<string | null>;
  addParcelLine: (input: {
    sheet: string;
    sku: string;
    rack: string;
    qtyUnits: number;
    packMode: boolean;
    packQty: number;
    boxCount: number | null;
    parcelId: string;
    parcelExpected: number;
  }) => Promise<string | null>;
  sealParcel: (input: {sheet: string; parcelId: string}) => Promise<string | null>;
  removeSheetLine: (input: {line: string}) => Promise<string | null>;
  openSheet: (input: {sheet: string}) => Promise<string | null>;
  assignSheet: (input: {sheet: string; picker: string}) => Promise<string | null>;
  assignSheetResult: (input: {sheet: string; picker: string}) => Promise<ActionResult>;
  reassignSheet: (input: {sheet: string; picker: string}) => Promise<string | null>;
  reassignSheetResult: (input: {sheet: string; picker: string}) => Promise<ActionResult>;
  unassignSheet: (input: {sheet: string}) => Promise<string | null>;
  cancelSheet: (input: {sheet: string; reason: string}) => Promise<string | null>;
  cancelSheetResult: (input: {sheet: string; reason: string}) => Promise<ActionResult>;
  deleteDraft: (input: {sheet: string}) => Promise<string | null>;
  deleteDraftResult: (input: {sheet: string}) => Promise<ActionResult>;
  confirmReceipt: (input: {sheet: string}) => Promise<string | null>;
  confirmReceiptResult: (input: {sheet: string}) => Promise<ActionResult>;
  confirmLine: (input: {
    line: string;
    rackToken: string;
    countedQty: number;
    fillLevel: number;
    itemBarcode?: string | null;
    closeToken?: string | null;
  }) => Promise<string | null>;
  confirmLineResult: (input: {
    line: string;
    rackToken: string;
    countedQty: number;
    fillLevel: number;
    itemBarcode?: string | null;
    closeToken?: string | null;
  }) => Promise<ActionResult>;
  raiseIssue: (input: {
    line: string;
    kind: IssueKind;
    note?: string;
    voicePath?: string | null;
    countedQty?: number | null;
  }) => Promise<string | null>;
  raiseIssueResult: (input: {
    line: string;
    kind: IssueKind;
    note?: string;
    voicePath?: string | null;
    countedQty?: number | null;
  }) => Promise<ActionResult>;
  resolveIssue: (input: {
    issue: string;
    resolution: IssueResolution;
    newRack?: string | null;
    note?: string;
    fillLevel?: number | null;
  }) => Promise<string | null>;
  resolveIssueResult: (input: {
    issue: string;
    resolution: IssueResolution;
    newRack?: string | null;
    note?: string;
    fillLevel?: number | null;
  }) => Promise<ActionResult>;
  requestCatalogItem: (input: {
    barcode: string;
    name: string;
    skuCode?: string | null;
    packQty?: number;
    note?: string;
  }) => Promise<string | null>;
  approveCatalogRequest: (input: {
    request: string;
    racks: string[];
    name?: string | null;
    skuCode?: string | null;
    packQty?: number | null;
  }) => Promise<{sku?: Sku; error?: string; code?: string | null; params?: ActionResult['params']}>;
  setSkuRacks: (input: {sku: string; rackIds: string[]}) => Promise<string | null>;
  setSkuPhoto: (input: {sku: string; path: string}) => Promise<string | null>;
  rejectCatalogRequest: (input: {
    request: string;
    reason: string;
  }) => Promise<string | null>;
  rejectCatalogRequestResult: (input: {request: string; reason: string}) => Promise<ActionResult>;
  requestRack: (input: {
    sku: string;
    reason: string;
    scope: RackRequestScope;
    sheet?: string | null;
    proposedRack?: string | null;
  }) => Promise<string | null>;
  approveRackRequest: (input: {
    request: string;
    rack: string;
    scope: RackRequestScope;
  }) => Promise<string | null>;
  approveRackRequestResult: (input: {
    request: string;
    rack: string;
    scope: RackRequestScope;
  }) => Promise<ActionResult>;
  rejectRackRequest: (input: {request: string; reason: string}) => Promise<string | null>;
  rejectRackRequestResult: (input: {request: string; reason: string}) => Promise<ActionResult>;
  receiveBacklog: (input: {item: string}) => Promise<string | null>;
  /** Picker taps "kept at the desk": stamps the claim, managers are told. */
  claimBacklog: (input: {item: string}) => Promise<string | null>;
  addBacklogLine: (input: {
    sheet: string;
    item: string;
    rack: string;
    qtyUnits: number;
  }) => Promise<string | null>;
  writeOffBacklog: (input: {
    item: string;
    qty: number;
    reason: string;
  }) => Promise<string | null>;
  setRackFill: (input: {rack: string; level: number}) => Promise<string | null>;
  rotateRackQr: (input: {rack: string}) => Promise<string | null>;
  adjustStock: (input: {
    rack: string;
    sku: string;
    newQty: number;
    reason: string;
  }) => Promise<string | null>;
  todayCount: number;
  refreshTodayCount: () => Promise<void>;
  hasMoreHistory: boolean;
  loadingMore: boolean;
  loadMoreMovements: () => Promise<string | null>;
  markNotificationsRead: (input?: {ids?: number[] | null}) => Promise<string | null>;
  registerDeviceToken: (input: {token: string; platform: string}) => Promise<string | null>;
  unregisterDeviceToken: (input: {token: string}) => Promise<string | null>;
  fetchSheetEvents: (sheetId: string) => Promise<SheetEvent[] | string>;
  pendingRoute: {
    kind: string;
    sheetId?: string;
    lineId?: string;
    issueId?: string;
    requestId?: string;
  } | null;
  setPendingRoute: (
    r: {
      kind: string;
      sheetId?: string;
      lineId?: string;
      issueId?: string;
      requestId?: string;
    } | null,
  ) => void;
  now: () => string;
}
