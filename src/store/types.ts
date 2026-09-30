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
  | 'request_catalog';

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

export type MoveType = 'in' | 'out' | 'adjust';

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

export type LineStatus = 'pending' | 'done' | 'escalated' | 'cancelled';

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
  | 'dismissed';

export type RequestStatus = 'pending' | 'approved' | 'rejected';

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
  | 'catalog_rejected';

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
  cancelledAt: string | null;
  cancelReason: string | null;
  note: string;
  createdAt: string;
  updatedAt: string;
  lines: SheetLine[];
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
  title: string;
  body: string;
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
