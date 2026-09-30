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
  | 'manage_permissions';

export type RoleTemplate = 'Admin' | 'Supervisor' | 'Floor' | 'Custom';
export type SessionType = 'in' | 'out';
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
}

export interface Sku {
  id: string;
  barcode: string;
  code: string;
  name: string;
  pack: number;
}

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
}

export interface SessionLine {
  name: string;
  code: string;
  qty: number;
  skuId: string;
  rackId: string;
  rackCode: string;
  type: SessionType;
}

export interface ScanDraft {
  barcode: string;
  skuCode: string;
  name: string;
  /** Unit mode: pieces. Box mode: number of boxes. */
  qty: number;
  /** Units in each box. Required in box mode. 0 means not set yet. */
  pack: number;
  onHand: number;
  rack: string | null;
}

export interface Session {
  type: SessionType;
  rack: string | null;
  cloudId: string | null;
  lines: SessionLine[];
  last: {name: string; barcode: string; delta: string; onRack: string} | null;
  started: string;
  draft: ScanDraft | null;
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

export interface Sheet {
  title: string;
  body: string;
  actions: SheetAction[];
}
