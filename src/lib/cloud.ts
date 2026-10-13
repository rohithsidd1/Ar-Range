import {stamp, todayLabel, type Lang} from '../store/persist';
import {CLIENT_ERRORS, ERROR_STRINGS, renderError, type ErrorParams} from '../i18n/errors';
import {tr} from '../i18n/dict';
import {currentLang, setCurrentLang} from '../i18n/langStore';
import type {
  AppNotification,
  BacklogItem,
  CatalogRequest,
  Movement,
  Permission,
  PickerStatus,
  Rack,
  RoleTemplate,
  Sheet,
  SheetEvent,
  SheetIssue,
  SheetLine,
  Sku,
  RackRequest,
  User,
} from '../store/types';
import type {StockMap} from '../store/types';

export type {StockMap};

import {supabase} from './supabase';
import {publicUrl} from '../media/storage';

export type GodownSnapshot = {
  meId: string;
  lang: Lang;
  godownId: string;
  godownName: string;
  minVersion: string;
  configNotice: string;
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
  notifications: AppNotification[];
  pickers: PickerStatus[];
  rackRequests: RackRequest[];
  backlog: BacklogItem[];
  audit: string;
};

export type SheetsSnapshot = {
  sheets: Sheet[];
  issues: SheetIssue[];
  requests: CatalogRequest[];
  notifications: AppNotification[];
  pickers: PickerStatus[];
  stock: StockMap;
  skuRacks: Record<string, Rack[]>;
  rackOverrides: Record<string, Record<string, Rack[]>>;
  backlog: BacklogItem[];
};

export function snapshotSummary(data: GodownSnapshot): string {
  const units = data.racks.reduce((n, r) => {
    const row = data.stock[r.code] || {};
    return (
      n + Object.values(row).reduce((a, b) => a + (b?.onHand || 0), 0)
    );
  }, 0);
  const today = data.movements.filter(m => m.day === todayLabel()).length;
  const people = data.users.filter(u => u.active).length;
  return `Live. ${data.racks.length} racks · ${units} units · ${data.skus.length} SKUs · ${today} today · ${people} people.`;
}

const FULL_ROW_PERMS = [
  'manage_users',
  'manage_permissions',
  'assign_sheet',
  'resolve_issue',
  'approve_catalog',
  'confirm_receipt',
] as const;

export const canSeeFullProfiles = (
  meId: string,
  meTemplate: ProfileRow['role_template'],
  permRows: PermRow[],
): boolean => {
  if (meTemplate === 'admin') return true;
  return permRows.some(
    p =>
      p.user_id === meId &&
      (FULL_ROW_PERMS as readonly string[]).includes(p.permission) &&
      !!p.granted,
  );
};

const peopleToProfileRows = (
  people: PeopleRow[],
  me: ProfileRow,
): ProfileRow[] =>
  people.map(p =>
    p.id === me.id
      ? me
      : {
          id: p.id,
          godown_id: p.godown_id,
          full_name: p.full_name,
          role_template: p.role_template,
          active: p.active,
        },
  );

type ProfileRow = {
  id: string;
  org_id?: string;
  godown_id: string;
  full_name: string;
  email?: string | null;
  role_template:
    | 'admin'
    | 'manager'
    | 'floor_manager'
    | 'picker'
    | 'supervisor'
    | 'floor'
    | 'custom';
  active: boolean;
  lang: Lang;
  last_seen_at?: string | null;
};

// Row from public.v_people (names list every role may read).
type PeopleRow = {
  id: string;
  full_name: string;
  role_template: ProfileRow['role_template'];
  active: boolean;
  godown_id: string;
};

type RackRow = {
  id: string;
  code: string;
  zone: string | null;
  note: string | null;
  fill_level: number;
  qr_token: string;
  fill_updated_at: string | null;
  archived_at: string | null;
};

type SkuRackRow = {
  sku_id: string;
  rack_id: string;
};

type RackOverrideRow = {
  sheet_id: string;
  sku_id: string;
  rack_id: string;
};

type SkuRow = {
  id: string;
  barcode: string;
  sku_code: string;
  name: string;
  pack_qty: number;
  image_path: string | null;
};

type StockRow = {
  qty_on_hand: number;
  qty_reserved: number;
  rack_id: string;
  sku_id: string;
};

type IncomingRow = {
  rack_id: string;
  sku_id: string;
  qty_incoming: number;
};

type MoveRow = {
  id: number;
  type: Movement['type'];
  sku_name: string;
  barcode: string;
  rack_code: string;
  qty: number;
  qty_before: number;
  qty_after: number;
  actor_name: string;
  created_at: string;
  pack_mode: boolean;
  sheet_id: string | null;
  sheet_line_id: number | string | null;
  note: string | null;
};

type PermRow = {
  user_id: string;
  permission: Permission;
  granted: boolean;
};

type AuditRow = {
  permission: Permission;
  old_value: boolean | null;
  new_value: boolean;
  created_at: string;
  actor_id: string;
  target_user_id: string;
};

type SheetLineRow = {
  id: string;
  sheet_id: string;
  position: number;
  sku_id: string;
  barcode: string;
  sku_name: string;
  rack_id: string;
  rack_code: string;
  qty_units: number;
  pack_mode: boolean;
  pack_qty: number;
  box_count: number | null;
  status: SheetLine['status'];
  picked_qty: number | null;
  confirmed_at: string | null;
  confirmed_by: string | null;
  movement_id: number | null;
  replaced_by_line_id: string | null;
  backlog_item_id: string | null;
  parcel_id?: string | null;
  parcel_expected?: number | null;
  parcel_sealed?: boolean | null;
};

type SheetRow = {
  id: string;
  godown_id: string;
  type: Sheet['type'];
  number: string;
  status: Sheet['status'];
  created_by: string;
  assigned_to: string | null;
  assigned_at: string | null;
  started_at: string | null;
  picked_at: string | null;
  completed_at: string | null;
  completed_by: string | null;
  cancelled_at: string | null;
  cancelled_by: string | null;
  cancel_reason: string | null;
  note: string | null;
  created_at: string;
  updated_at: string;
  sheet_lines: SheetLineRow[] | null;
};

type IssueRow = {
  id: string;
  sheet_id: string;
  line_id: string;
  raised_by: string;
  kind: SheetIssue['kind'];
  note: string | null;
  voice_path: string | null;
  counted_qty: number | null;
  status: SheetIssue['status'];
  resolution: SheetIssue['resolution'];
  resolved_by: string | null;
  resolved_at: string | null;
  resolution_note: string | null;
  created_at: string;
};

type RequestRow = {
  id: string;
  requested_by: string;
  barcode: string;
  name: string;
  sku_code: string;
  pack_qty: number;
  note: string | null;
  status: CatalogRequest['status'];
  reviewed_by: string | null;
  reviewed_at: string | null;
  reject_reason: string | null;
  created_sku_id: string | null;
  created_at: string;
};

type NotifRow = {
  id: number;
  kind: AppNotification['kind'];
  params: Record<string, string | number | null> | null;
  sheet_id: string | null;
  line_id: string | null;
  issue_id: string | null;
  request_id: string | null;
  read_at: string | null;
  created_at: string;
};

type RackRequestRow = {
  id: string;
  sheet_id: string | null;
  sku_id: string;
  proposed_rack_id: string | null;
  scope: RackRequest['scope'];
  reason: string;
  status: RackRequest['status'];
  requested_by: string;
  created_at: string;
};

type BacklogRow = {
  id: string;
  sku_id: string;
  barcode: string;
  sku_name: string;
  qty_units: number;
  source_sheet_id: string;
  source_line_id: string;
  issue_id: string | null;
  status: BacklogItem['status'];
  received_by: string | null;
  received_at: string | null;
  kept_by?: string | null;
  kept_at?: string | null;
  kept_by_name?: string | null;
  written_off_by: string | null;
  written_off_at: string | null;
  write_off_reason: string | null;
  note: string | null;
  created_at: string;
  remaining: number;
  source_sheet_number: string;
  received_by_name: string | null;
};

type PickerRow = {
  user_id: string;
  full_name: string;
  active_sheet_id: string | null;
  active_sheet_number: string | null;
};

const PERM_KEYS: Permission[] = [
  'stock_in',
  'stock_out',
  'find_stock',
  'view_history',
  'create_sku',
  'edit_sku',
  'create_rack',
  'edit_rack',
  'archive_rack',
  'undo_own',
  'undo_any',
  'manage_users',
  'manage_permissions',
  'create_sheet',
  'assign_sheet',
  'pick_sheet',
  'confirm_receipt',
  'approve_catalog',
  'resolve_issue',
  'request_catalog',
  'request_rack',
  'allocate_rack',
];

const emptyPerms = (): User['perms'] => {
  const next = {} as User['perms'];
  PERM_KEYS.forEach(k => {
    next[k] = false;
  });
  return next;
};

export const toAppTemplate = (
  t: ProfileRow['role_template'],
): RoleTemplate => {
  if (t === 'admin') return 'Admin';
  if (t === 'manager') return 'Manager';
  if (t === 'floor_manager') return 'FloorManager';
  if (t === 'picker') return 'Picker';
  if (t === 'supervisor') return 'Supervisor';
  if (t === 'floor') return 'Floor';
  return 'Custom';
};

export const toDbTemplate = (
  t: RoleTemplate,
): ProfileRow['role_template'] => {
  if (t === 'Admin') return 'admin';
  if (t === 'Manager') return 'manager';
  if (t === 'FloorManager') return 'floor_manager';
  if (t === 'Picker') return 'picker';
  if (t === 'Supervisor') return 'supervisor';
  if (t === 'Floor') return 'floor';
  return 'custom';
};

export type CodedError = {message?: string; code?: string; details?: string};

export const errorDetails = (details: unknown): ErrorParams => {
  if (typeof details !== 'string') return {};
  try {
    const parsed: unknown = JSON.parse(details);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return Object.fromEntries(Object.entries(parsed).filter(([key, value]) =>
      /^[a-zA-Z_][a-zA-Z_0-9]*$/.test(key) &&
      (typeof value === 'string' || (typeof value === 'number' && Number.isFinite(value)) || value === null),
    )) as ErrorParams;
  } catch {
    return {};
  }
};

export const serverErrorCode = (err: CodedError | null | undefined): string | null => {
  const message = (err?.message ?? '').trim();
  if (err?.code !== 'P0001' && !/^P0001:\s*/i.test(message)) return null;
  const code = message.replace(/^P0001:\s*/i, '').trim();
  return /^[A-Z][A-Z_0-9]*$/.test(code) ? code : null;
};

export const translateError = (err: CodedError | null | undefined, lang: Lang): string => {
  const message = err?.message ?? '';
  const code = serverErrorCode(err) ?? message.trim();
  if (/^[A-Z_]+$/.test(code)) {
    if (!Object.prototype.hasOwnProperty.call(ERROR_STRINGS.en, code)) {
      return __DEV__ ? code : tr(lang, 'somethingWrong');
    }
    const rendered = renderError(lang, code, errorDetails(err?.details));
    return /\{\w+\}/.test(rendered) ? tr(lang, 'somethingWrong') : rendered;
  }
  if (/network request failed|failed to fetch|network|timeout|abort/i.test(message)) return CLIENT_ERRORS[lang].network;
  if (/invalid login/i.test(message)) return CLIENT_ERRORS[lang].login;
  if (/email not confirmed/i.test(message)) return CLIENT_ERRORS[lang].email;
  if (/jwt expired|invalid jwt|auth session missing/i.test(message) || err?.code === 'PGRST301') {
    return renderError(lang, 'NOT_SIGNED_IN');
  }
  if (err?.code === '23505' || /duplicate key/i.test(message)) {
    if (/barcode/i.test(message)) return CLIENT_ERRORS[lang].barcode;
    if (/sku_code/i.test(message)) return renderError(lang, 'SKU_TAKEN');
    if (/racks/i.test(message) || /code/i.test(message)) return CLIENT_ERRORS[lang].rack;
    if (/email/i.test(message)) return renderError(lang, 'EMAIL_TAKEN');
  }
  return tr(lang, 'somethingWrong');
};

const lastLabel = (iso: string | null | undefined) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return '—';
  const when = stamp(d);
  if (d.toDateString() === new Date().toDateString()) return when.last;
  return `${when.day} ${when.time}`;
};

const mapUser = (row: ProfileRow, permRows: PermRow[]): User => {
  const perms = emptyPerms();
  permRows
    .filter(p => p.user_id === row.id)
    .forEach(p => {
      perms[p.permission] = !!p.granted;
    });
  if (row.role_template === 'admin') {
    PERM_KEYS.forEach(k => {
      perms[k] = true;
    });
  }
  return {
    id: row.id,
    name: row.full_name,
    email: row.email ?? '—',
    template: toAppTemplate(row.role_template),
    active: row.active,
    last: lastLabel(row.last_seen_at),
    perms,
  };
};

export const mapRack = (row: RackRow): Rack => ({
  id: row.id,
  code: row.code,
  zone: row.zone || '',
  note: row.note || '',
  fillLevel:
    row.fill_level >= 0 && row.fill_level <= 4
      ? (row.fill_level as Rack['fillLevel'])
      : 0,
  qrToken: row.qr_token || '',
  fillUpdatedAt: row.fill_updated_at,
  archivedAt: row.archived_at,
});

export const mapSku = (row: SkuRow): Sku => ({
  id: row.id,
  barcode: row.barcode,
  code: row.sku_code,
  name: row.name,
  pack: row.pack_qty,
  imagePath: row.image_path,
});

export const skuPhotoUrl = (path: string | null): string | null => {
  if (!path) return null;
  if (/^https?:\/\//i.test(path)) return path;
  try {
    return publicUrl(path);
  } catch {
    return null;
  }
};

export const mapMovement = (
  row: MoveRow,
  sheets?: Pick<Sheet, 'id' | 'number'>[],
): Movement => {
  const when = stamp(new Date(row.created_at));
  const sheetId = (row.sheet_id as string | null) ?? null;
  const sheetNumber =
    sheetId && sheets
      ? (sheets.find(s => s.id === sheetId)?.number ?? null)
      : null;
  return {
    id: Number(row.id),
    type: row.type,
    name: row.sku_name,
    barcode: row.barcode,
    rack: row.rack_code,
    qty: row.qty,
    before: row.qty_before,
    after: row.qty_after,
    actor: row.actor_name,
    time: when.time,
    day: when.day,
    box: !!row.pack_mode,
    sheetId,
    sheetNumber,
    note: row.note ?? '',
    createdAt: row.created_at,
  };
};

export const mapSheetLine = (
  row: SheetLineRow,
  skuCode: string,
): SheetLine => ({
  id: row.id,
  sheetId: row.sheet_id,
  position: row.position,
  skuId: row.sku_id,
  skuCode,
  skuName: row.sku_name,
  barcode: row.barcode,
  rackId: row.rack_id,
  rackCode: row.rack_code,
  qtyUnits: row.qty_units,
  packMode: !!row.pack_mode,
  packQty: row.pack_qty,
  boxCount: row.box_count,
  status: row.status,
  pickedQty: row.picked_qty,
  confirmedAt: row.confirmed_at,
  confirmedBy: row.confirmed_by,
  movementId: row.movement_id == null ? null : Number(row.movement_id),
  replacedByLineId: row.replaced_by_line_id,
  backlogItemId: row.backlog_item_id ?? null,
  parcelId: row.parcel_id ?? null,
  parcelExpected: row.parcel_expected ?? null,
  parcelSealed: !!row.parcel_sealed,
});

export const mapSheet = (
  row: SheetRow,
  users: User[],
  skuById: Record<string, string>,
): Sheet => {
  const lines = [...(row.sheet_lines || [])]
    .sort((a, b) => a.position - b.position)
    .map(l => mapSheetLine(l, skuById[l.sku_id] || ''));
  const createdBy = users.find(u => u.id === row.created_by);
  const assignedTo = row.assigned_to
    ? users.find(u => u.id === row.assigned_to)
    : undefined;
  const completedBy = row.completed_by
    ? users.find(u => u.id === row.completed_by)
    : undefined;
  const cancelledBy = row.cancelled_by
    ? users.find(u => u.id === row.cancelled_by)
    : undefined;
  return {
    id: row.id,
    type: row.type,
    number: row.number,
    status: row.status,
    createdBy: row.created_by,
    createdByName: createdBy?.name || 'Someone',
    assignedTo: row.assigned_to,
    assignedToName: assignedTo?.name || null,
    assignedAt: row.assigned_at,
    startedAt: row.started_at,
    pickedAt: row.picked_at,
    completedAt: row.completed_at,
    completedBy: row.completed_by,
    completedByName: completedBy?.name || null,
    cancelledAt: row.cancelled_at,
    cancelledBy: row.cancelled_by,
    cancelledByName: cancelledBy?.name || null,
    cancelReason: row.cancel_reason,
    note: row.note || '',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    lines,
  };
};

type SheetEventRow = {
  id: number;
  sheet_id: string;
  line_id: string | null;
  actor_id: string;
  kind: SheetEvent['kind'];
  payload: Record<string, unknown> | null;
  created_at: string;
};

export const mapSheetEvent = (
  row: SheetEventRow,
  users: User[],
): SheetEvent => ({
  id: Number(row.id),
  kind: row.kind,
  actorName: users.find(u => u.id === row.actor_id)?.name || 'Someone',
  payload: row.payload || {},
  createdAt: row.created_at,
});

export async function loadSheetEvents(args: {
  sheetId: string;
  users: User[];
}): Promise<SheetEvent[] | {error: string}> {
  const {data, error} = await supabase
    .from('sheet_events')
    .select('id, sheet_id, line_id, actor_id, kind, payload, created_at')
    .eq('sheet_id', args.sheetId)
    .order('created_at', {ascending: true})
    .limit(300);
  if (error) {
    return {error: translateError(error, currentLang())};
  }
  return ((data || []) as SheetEventRow[]).map(row =>
    mapSheetEvent(row, args.users),
  );
}

export const mapSheetIssue = (
  row: IssueRow,
  users: User[],
): SheetIssue => ({
  id: row.id,
  sheetId: row.sheet_id,
  lineId: row.line_id,
  raisedBy: row.raised_by,
  raisedByName: users.find(u => u.id === row.raised_by)?.name || 'Someone',
  kind: row.kind,
  note: row.note || '',
  voicePath: row.voice_path,
  countedQty: row.counted_qty,
  status: row.status,
  resolution: row.resolution,
  resolvedBy: row.resolved_by,
  resolvedAt: row.resolved_at,
  resolutionNote: row.resolution_note || '',
  createdAt: row.created_at,
});

export const mapCatalogRequest = (
  row: RequestRow,
  users: User[],
): CatalogRequest => ({
  id: row.id,
  requestedBy: row.requested_by,
  requestedByName:
    users.find(u => u.id === row.requested_by)?.name || 'Someone',
  barcode: row.barcode,
  name: row.name,
  skuCode: row.sku_code,
  packQty: row.pack_qty,
  note: row.note || '',
  status: row.status,
  reviewedBy: row.reviewed_by,
  reviewedAt: row.reviewed_at,
  rejectReason: row.reject_reason,
  createdSkuId: row.created_sku_id,
  createdAt: row.created_at,
});

export const mapRackRequest = (
  row: RackRequestRow,
  users: User[],
  skuNameById: Record<string, string>,
): RackRequest => ({
  id: row.id,
  sheetId: row.sheet_id,
  skuId: row.sku_id,
  skuName: skuNameById[row.sku_id] || '—',
  proposedRackId: row.proposed_rack_id,
  scope: row.scope,
  reason: row.reason,
  requesterName:
    users.find(u => u.id === row.requested_by)?.name || 'Someone',
  status: row.status,
  createdAt: row.created_at,
});

export const mapBacklogItem = (row: BacklogRow): BacklogItem => ({
  id: row.id,
  skuId: row.sku_id,
  skuName: row.sku_name,
  barcode: row.barcode,
  qtyUnits: row.qty_units,
  sourceSheetId: row.source_sheet_id,
  sourceSheetNumber: row.source_sheet_number,
  sourceLineId: row.source_line_id,
  issueId: row.issue_id,
  status: row.status,
  receivedBy: row.received_by,
  receivedByName: row.received_by_name,
  receivedAt: row.received_at,
  keptBy: row.kept_by ?? null,
  keptByName: row.kept_by_name ?? null,
  keptAt: row.kept_at ?? null,
  writtenOffBy: row.written_off_by,
  writtenOffAt: row.written_off_at,
  writeOffReason: row.write_off_reason,
  note: row.note || '',
  createdAt: row.created_at,
  remaining: row.remaining,
});

export const mapNotification = (row: NotifRow): AppNotification => ({
  id: Number(row.id),
  kind: row.kind,
  params: row.params && typeof row.params === 'object' && !Array.isArray(row.params)
    ? row.params : {},
  sheetId: row.sheet_id,
  lineId: row.line_id,
  issueId: row.issue_id,
  requestId: row.request_id,
  readAt: row.read_at,
  createdAt: row.created_at,
});

export const mapPicker = (row: PickerRow): PickerStatus => ({
  userId: row.user_id,
  name: row.full_name,
  activeSheetId: row.active_sheet_id,
  activeSheetNumber: row.active_sheet_number,
});

const ZERO_CELL = {onHand: 0, reserved: 0, available: 0, incoming: 0};

/** SKU → its linked racks, each list sorted by rack code. */
const buildSkuRacks = (
  rows: SkuRackRow[],
  racks: Rack[],
): Record<string, Rack[]> => {
  const rackById = Object.fromEntries(racks.map(r => [r.id, r]));
  const map: Record<string, Rack[]> = {};
  rows.forEach(row => {
    const rack = rackById[row.rack_id];
    if (!rack) return;
    if (!map[row.sku_id]) map[row.sku_id] = [];
    map[row.sku_id].push(rack);
  });
  Object.values(map).forEach(list =>
    list.sort((a, b) => a.code.localeCompare(b.code)),
  );
  return map;
};

/** sheet → SKU → its overridden racks, each list sorted by rack code. */
const buildRackOverrides = (
  rows: RackOverrideRow[],
  racks: Rack[],
): Record<string, Record<string, Rack[]>> => {
  const rackById = Object.fromEntries(racks.map(r => [r.id, r]));
  const map: Record<string, Record<string, Rack[]>> = {};
  rows.forEach(row => {
    const rack = rackById[row.rack_id];
    if (!rack) return;
    if (!map[row.sheet_id]) map[row.sheet_id] = {};
    if (!map[row.sheet_id][row.sku_id]) map[row.sheet_id][row.sku_id] = [];
    map[row.sheet_id][row.sku_id].push(rack);
  });
  Object.values(map).forEach(bySku =>
    Object.values(bySku).forEach(list =>
      list.sort((a, b) => a.code.localeCompare(b.code)),
    ),
  );
  return map;
};

const buildStock = (
  rows: StockRow[],
  incoming: IncomingRow[],
  racks: Rack[],
  skus: Sku[],
): StockMap => {
  const rackById = Object.fromEntries(racks.map(r => [r.id, r.code]));
  const skuById = Object.fromEntries(skus.map(s => [s.id, s.code]));
  const stock: StockMap = {};
  const put = (rack: string, sku: string) => {
    if (!stock[rack]) stock[rack] = {};
    if (!stock[rack][sku]) stock[rack][sku] = {...ZERO_CELL};
    return stock[rack][sku];
  };
  rows.forEach(row => {
    const rack = rackById[row.rack_id];
    const sku = skuById[row.sku_id];
    if (!rack || !sku) return;
    const cell = put(rack, sku);
    cell.onHand = row.qty_on_hand;
    cell.reserved = row.qty_reserved || 0;
    cell.available = row.qty_on_hand - (row.qty_reserved || 0);
  });
  incoming.forEach(row => {
    const rack = rackById[row.rack_id];
    const sku = skuById[row.sku_id];
    if (!rack || !sku) return;
    put(rack, sku).incoming = row.qty_incoming;
  });
  return stock;
};

const formatAudit = (
  row: AuditRow | null,
  users: User[],
): string => {
  if (!row) return 'No permission changes yet.';
  const actor = users.find(u => u.id === row.actor_id)?.name || 'Someone';
  const target = users.find(u => u.id === row.target_user_id)?.name || 'a user';
  const when = stamp(new Date(row.created_at));
  return `${actor} set ${row.permission} ${row.old_value ? 'true' : 'false'} → ${
    row.new_value ? 'true' : 'false'
  } on ${target} at ${when.time}.`;
};

const weekAgoIso = () => new Date(Date.now() - 7 * 86400000).toISOString();

async function loadSheetQueries(godownId: string, meId: string) {
  const week = weekAgoIso();
  return Promise.all([
    supabase
      .from('sheets')
      .select('*, sheet_lines(*)')
      .eq('godown_id', godownId)
      .or(
        `status.in.(draft,open,assigned,in_progress,picked),completed_at.gt.${week},cancelled_at.gt.${week}`,
      )
      .order('created_at', {ascending: false})
      .limit(200),
    supabase
      .from('sheet_issues')
      .select(
        'id, sheet_id, line_id, raised_by, kind, note, voice_path, counted_qty, status, resolution, resolved_by, resolved_at, resolution_note, created_at',
      )
      .eq('godown_id', godownId)
      .or(`status.eq.open,created_at.gt.${week}`)
      .order('created_at', {ascending: false})
      .limit(200),
    supabase
      .from('catalog_requests')
      .select(
        'id, requested_by, barcode, name, sku_code, pack_qty, note, status, reviewed_by, reviewed_at, reject_reason, created_sku_id, created_at',
      )
      .eq('godown_id', godownId)
      .or(`status.eq.pending,created_at.gt.${week}`)
      .order('created_at', {ascending: false})
      .limit(100),
    supabase
      .from('notifications')
      .select(
        'id, kind, params, sheet_id, line_id, issue_id, request_id, read_at, created_at',
      )
      .eq('user_id', meId)
      .order('created_at', {ascending: false})
      .limit(100),
    supabase.from('v_stock_available').select('*').eq('godown_id', godownId),
    supabase.from('v_incoming').select('*').eq('godown_id', godownId),
    supabase.from('v_picker_status').select('*').eq('godown_id', godownId),
    // RLS scopes both to the caller's godown (sku_racks select policy, the
    // view's security_invoker), so no godown filter is needed here.
    supabase.from('v_sku_racks').select('sku_id, rack_id'),
    supabase.from('sku_rack_overrides').select('sheet_id, sku_id, rack_id'),
    supabase
      .from('rack_requests')
      .select(
        'id, sheet_id, sku_id, proposed_rack_id, scope, reason, status, requested_by, created_at',
      )
      .eq('godown_id', godownId)
      .order('created_at', {ascending: false})
      .limit(100),
    supabase
      .from('v_backlog')
      .select('*')
      .eq('godown_id', godownId)
      .order('created_at', {ascending: false})
      .limit(200),
  ]);
}

function mapSheetResults(
  results: Awaited<ReturnType<typeof loadSheetQueries>>,
  users: User[],
  racks: Rack[],
  skus: Sku[],
): SheetsSnapshot | {error: string} {
  const [
    sheetsRes,
    issuesRes,
    requestsRes,
    notifsRes,
    availRes,
    incomingRes,
    pickersRes,
    skuRacksRes,
    overridesRes,
    rackRequestsRes,
    backlogRes,
  ] = results;
  const firstErr =
    sheetsRes.error ||
    issuesRes.error ||
    requestsRes.error ||
    notifsRes.error ||
    availRes.error ||
    incomingRes.error ||
    pickersRes.error ||
    skuRacksRes.error ||
    overridesRes.error ||
    rackRequestsRes.error ||
    backlogRes.error;
  if (firstErr) {
    return {error: translateError(firstErr, currentLang())};
  }
  const skuById = Object.fromEntries(skus.map(s => [s.id, s.code]));
  const skuNameById = Object.fromEntries(skus.map(s => [s.id, s.name]));
  return {
    sheets: ((sheetsRes.data || []) as SheetRow[]).map(row =>
      mapSheet(row, users, skuById),
    ),
    issues: ((issuesRes.data || []) as IssueRow[]).map(row =>
      mapSheetIssue(row, users),
    ),
    requests: ((requestsRes.data || []) as RequestRow[]).map(row =>
      mapCatalogRequest(row, users),
    ),
    notifications: ((notifsRes.data || []) as NotifRow[]).map(mapNotification),
    pickers: ((pickersRes.data || []) as PickerRow[]).map(mapPicker),
    stock: buildStock(
      (availRes.data || []) as StockRow[],
      (incomingRes.data || []) as IncomingRow[],
      racks,
      skus,
    ),
    skuRacks: buildSkuRacks(
      (skuRacksRes.data || []) as SkuRackRow[],
      racks,
    ),
    rackOverrides: buildRackOverrides(
      (overridesRes.data || []) as RackOverrideRow[],
      racks,
    ),
    rackRequests: ((rackRequestsRes.data || []) as RackRequestRow[]).map(row =>
      mapRackRequest(row, users, skuNameById),
    ),
    backlog: ((backlogRes.data || []) as BacklogRow[]).map(mapBacklogItem),
  };
}

export async function loadSheets(args: {
  godownId: string;
  meId: string;
  users: User[];
  racks: Rack[];
  skus: Sku[];
}): Promise<SheetsSnapshot | {error: string}> {
  const results = await loadSheetQueries(args.godownId, args.meId);
  return mapSheetResults(results, args.users, args.racks, args.skus);
}

export async function loadGodown(): Promise<
  {ok: true; data: GodownSnapshot} | {ok: false; error: string; signOut?: boolean}
> {
  const {data: sessionData} = await supabase.auth.getSession();
  const user = sessionData.session?.user;
  if (!user) {
    return {ok: false, error: 'Not signed in', signOut: true};
  }

  const {data: profile, error: profileErr} = await supabase.rpc(
    'current_profile',
  );

  if (profileErr) {
    return {ok: false, error: translateError(profileErr, currentLang())};
  }
  const row = (Array.isArray(profile) ? profile[0] : profile) as
    | ProfileRow
    | null;
  if (!row?.id) {
    return {
      ok: false,
      error: 'Ask admin to provision this account.',
      signOut: true,
    };
  }
  if (!row.active) {
    return {
      ok: false,
      error: 'This account is disabled. Ask admin.',
      signOut: true,
    };
  }

  const me = row;
  const profileLang: Lang = me.lang === 'te' || me.lang === 'hi' ? me.lang : 'en';
  setCurrentLang(profileLang);
  const [
    godownRes,
    peopleRes,
    permsRes,
    racksRes,
    skusRes,
    movesRes,
    auditRes,
    configRes,
    sheetResults,
  ] = await Promise.all([
    supabase.from('godowns').select('id, name').eq('id', me.godown_id).single(),
    // Names list every role may read; full profiles only when permitted (below).
    supabase
      .from('v_people')
      .select('id, full_name, role_template, active, godown_id')
      .order('full_name'),
    supabase.from('user_permissions').select('user_id, permission, granted'),
    supabase
      .from('racks')
      .select('id, code, zone, note, fill_level, qr_token, fill_updated_at')
      .eq('godown_id', me.godown_id)
      .is('archived_at', null)
      .order('code'),
    supabase
      .from('skus')
      .select('id, barcode, sku_code, name, pack_qty, image_path')
      .eq('godown_id', me.godown_id)
      .order('name'),
    supabase
      .from('movements')
      .select(
        'id, type, sku_name, barcode, rack_code, qty, qty_before, qty_after, actor_name, created_at, pack_mode, sheet_id, sheet_line_id, note',
      )
      .eq('godown_id', me.godown_id)
      .order('created_at', {ascending: false})
      .limit(300),
    supabase
      .from('permission_audit')
      .select(
        'permission, old_value, new_value, created_at, actor_id, target_user_id',
      )
      .eq('godown_id', me.godown_id)
      .order('created_at', {ascending: false})
      .limit(1),
    supabase
      .from('app_config')
      .select('min_version, notice')
      .eq('godown_id', me.godown_id)
      .maybeSingle(),
    loadSheetQueries(me.godown_id, me.id),
  ]);

  const firstErr =
    godownRes.error ||
    peopleRes.error ||
    permsRes.error ||
    racksRes.error ||
    skusRes.error ||
    movesRes.error ||
    auditRes.error;
  if (firstErr) {
    return {ok: false, error: translateError(firstErr, currentLang())};
  }

  const racks = ((racksRes.data || []) as RackRow[]).map(mapRack);
  const skus = ((skusRes.data || []) as SkuRow[]).map(mapSku);
  const permRows = (permsRes.data || []) as PermRow[];
  const people = ((peopleRes.data || []) as PeopleRow[]).filter(
    p => p.godown_id === me.godown_id,
  );
  let profileRows: ProfileRow[];
  if (canSeeFullProfiles(me.id, me.role_template, permRows)) {
    const {data: fullRes, error: fullErr} = await supabase
      .from('profiles')
      .select(
        'id, org_id, godown_id, full_name, email, role_template, active, last_seen_at',
      )
      .eq('godown_id', me.godown_id)
      .order('full_name');
    if (fullErr) {
      return {ok: false, error: translateError(fullErr, currentLang())};
    }
    profileRows = (fullRes || []) as ProfileRow[];
  } else {
    profileRows = peopleToProfileRows(people, me);
  }
  const users = profileRows.map(r => mapUser(r, permRows));
  const audit = formatAudit(
    ((auditRes.data || [])[0] as AuditRow | undefined) || null,
    users,
  );
  const sheetsPart = mapSheetResults(sheetResults, users, racks, skus);
  if ('error' in sheetsPart) {
    return {ok: false, error: sheetsPart.error};
  }

  return {
    ok: true,
    data: {
      meId: me.id,
      lang: profileLang,
      godownId: me.godown_id,
      godownName: (godownRes.data as {name: string} | null)?.name || '',
      minVersion:
        (configRes.data as {min_version: string} | null)?.min_version ?? '2.0.0',
      configNotice: (configRes.data as {notice: string} | null)?.notice ?? '',
      users,
      racks,
      skus,
      skuRacks: sheetsPart.skuRacks,
      rackOverrides: sheetsPart.rackOverrides,
      rackRequests: sheetsPart.rackRequests,
      backlog: sheetsPart.backlog,
      stock: sheetsPart.stock,
      movements: ((movesRes.data || []) as MoveRow[]).map(mrow =>
        mapMovement(mrow, sheetsPart.sheets),
      ),
      sheets: sheetsPart.sheets,
      issues: sheetsPart.issues,
      requests: sheetsPart.requests,
      notifications: sheetsPart.notifications,
      pickers: sheetsPart.pickers,
      audit,
    },
  };
}

export async function loadInventory(
  godownId: string,
  racks: Rack[],
  skus: Sku[],
  sheets?: Pick<Sheet, 'id' | 'number'>[],
): Promise<{stock: StockMap; movements: Movement[]} | {error: string}> {
  const [availRes, incomingRes, movesRes] = await Promise.all([
    supabase
      .from('v_stock_available')
      .select('*')
      .eq('godown_id', godownId),
    supabase.from('v_incoming').select('*').eq('godown_id', godownId),
    supabase
      .from('movements')
      .select(
        'id, type, sku_name, barcode, rack_code, qty, qty_before, qty_after, actor_name, created_at, pack_mode, sheet_id, sheet_line_id, note',
      )
      .eq('godown_id', godownId)
      .order('created_at', {ascending: false})
      .limit(300),
  ]);
  if (availRes.error || incomingRes.error || movesRes.error) {
    return {
      error: translateError(
        availRes.error || incomingRes.error || movesRes.error,
        currentLang(),
      ),
    };
  }
  return {
    stock: buildStock(
      (availRes.data || []) as StockRow[],
      (incomingRes.data || []) as IncomingRow[],
      racks,
      skus,
    ),
    movements: ((movesRes.data || []) as MoveRow[]).map(mrow =>
      mapMovement(mrow, sheets),
    ),
  };
}

export async function loadPeople(): Promise<
  {users: User[]; audit: string} | {error: string}
> {
  const loaded = await loadGodown();
  if (!loaded.ok) return {error: loaded.error};
  return {users: loaded.data.users, audit: loaded.data.audit};
}

const MOVE_COLS =
  'id, type, sku_name, barcode, rack_code, qty, qty_before, qty_after, actor_name, created_at, pack_mode, sheet_id, sheet_line_id, note';

export const localMidnightIso = (now = new Date()): string => {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  return d.toISOString();
};

// Server-side today counts per type (exact head counts, not the 300-row window).
export async function loadTodayCounts(
  godownId: string,
): Promise<{in: number; out: number; adjust: number; total: number} | {error: string}> {
  const midnight = localMidnightIso();
  const types = ['in', 'out', 'adjust'] as const;
  const results = await Promise.all(
    types.map(t =>
      supabase
        .from('movements')
        .select('id', {count: 'exact', head: true})
        .eq('godown_id', godownId)
        .eq('type', t)
        .gte('created_at', midnight),
    ),
  );
  const firstErr = results.find(r => r.error)?.error;
  if (firstErr) {
    return {error: translateError(firstErr, currentLang())};
  }
  const [cin, cout, cadj] = results.map(r => r.count ?? 0);
  return {in: cin, out: cout, adjust: cadj, total: cin + cout + cadj};
}

export type PollDelta = {
  sheets: Sheet[];
  lines: SheetLine[];
  issues: SheetIssue[];
  requests: CatalogRequest[];
  rackRequests: RackRequest[];
  backlog: BacklogItem[];
  notifications: AppNotification[];
  stockRows: Array<{rackId: string; skuId: string; qty_on_hand: number; qty_reserved: number}>;
  pickers: PickerStatus[];
  serverTime: string;
};

export const mergeById = <T extends {id: string | number}>(prev: T[], delta: T[]): {next: T[]; changed: boolean} => {
  if (delta.length === 0) return {next: prev, changed: false};
  const byId = new Map<string | number, T>();
  prev.forEach(r => byId.set(r.id, r));
  delta.forEach(r => byId.set(r.id, r));
  return {next: [...byId.values()], changed: true};
};

export const mergePollDelta = (
  prev: {sheets: Sheet[]; issues: SheetIssue[]; requests: CatalogRequest[]; rackRequests: RackRequest[]; backlog: BacklogItem[]; notifications: AppNotification[]; pickers: PickerStatus[]},
  delta: PollDelta,
): {sheets: Sheet[]; issues: SheetIssue[]; requests: CatalogRequest[]; rackRequests: RackRequest[]; backlog: BacklogItem[]; notifications: AppNotification[]; pickers: PickerStatus[]; changed: Record<string, boolean>} => {
  const sheetById = new Map(prev.sheets.map(s => [s.id, s]));
  delta.lines.forEach(line => {
    const sheet = sheetById.get(line.sheetId);
    if (!sheet) return;
    const i = sheet.lines.findIndex(l => l.id === line.id);
    if (i < 0) sheetById.set(sheet.id, {...sheet, lines: [...sheet.lines, line]});
    else {
      const lines = [...sheet.lines];
      lines[i] = line;
      sheetById.set(sheet.id, {...sheet, lines});
    }
  });
  const sheetsFromDelta = mergeById([...sheetById.values()].filter(s => !delta.sheets.some(d => d.id === s.id)), []);
  const s = mergeById(sheetsFromDelta.next, delta.sheets);
  const is = mergeById(prev.issues, delta.issues);
  const rq = mergeById(prev.requests, delta.requests);
  const rr = mergeById(prev.rackRequests, delta.rackRequests);
  const bl = mergeById(prev.backlog, delta.backlog);
  const nt = mergeById(prev.notifications, delta.notifications);
  const pk = mergeById(prev.pickers.map(p => ({...p, id: p.userId})), delta.pickers.map(p => ({...p, id: p.userId})));
  return {
    sheets: s.next,
    issues: is.next,
    requests: rq.next,
    rackRequests: rr.next,
    backlog: bl.next,
    notifications: nt.next.map(n => n as unknown as AppNotification),
    pickers: pk.next.map(p => ({userId: p.userId, name: p.name, activeSheetId: p.activeSheetId, activeSheetNumber: p.activeSheetNumber})),
    changed: {sheets: s.changed || delta.lines.length > 0, issues: is.changed, requests: rq.changed, rackRequests: rr.changed, backlog: bl.changed, notifications: nt.changed, pickers: pk.changed},
  };
};

export type MappedDelta = {
  sheets: Sheet[];
  lines: SheetLine[];
  issues: SheetIssue[];
  requests: CatalogRequest[];
  rackRequests: RackRequest[];
  backlog: BacklogItem[];
  notifications: AppNotification[];
  stock: Array<{rack_id: string; sku_id: string; qty_on_hand: number; qty_reserved: number}>;
  pickers: PickerStatus[];
  serverTime: string;
};

/** Map one poll_changes payload from raw server rows to app objects. */
export const mapPollDelta = (
  raw: Record<string, unknown>,
  users: User[],
  skus: Sku[],
): MappedDelta => {
  const rec = (k: string): unknown[] =>
    Array.isArray((raw as Record<string, unknown[]>)[k])
      ? (raw as Record<string, unknown[]>)[k]
      : [];
  const skuById = Object.fromEntries(skus.map(x => [x.id, x.code]));
  const skuNameById = Object.fromEntries(skus.map(x => [x.id, x.name]));
  return {
    sheets: (rec('sheets') as SheetRow[]).map(row =>
      mapSheet({...row, sheet_lines: []}, users, skuById),
    ),
    lines: (rec('lines') as SheetLineRow[]).map(row =>
      mapSheetLine(row, skuById[row.sku_id] || ''),
    ),
    issues: (rec('issues') as IssueRow[]).map(row =>
      mapSheetIssue(row, users),
    ),
    requests: (rec('requests') as RequestRow[]).map(row =>
      mapCatalogRequest(row, users),
    ),
    rackRequests: (rec('rack_requests') as RackRequestRow[]).map(row =>
      mapRackRequest(row, users, skuNameById),
    ),
    backlog: (rec('backlog') as BacklogRow[]).map(mapBacklogItem),
    notifications: (rec('notifications') as NotifRow[]).map(mapNotification),
    stock: rec('stock') as MappedDelta['stock'],
    pickers: (rec('pickers') as PickerRow[]).map(mapPicker),
    serverTime:
      typeof raw.server_time === 'string' ? raw.server_time : new Date().toISOString(),
  };
};

export async function loadMovementsBefore(args: {
  godownId: string;
  beforeIso: string;
  limit?: number;
  sheets?: Pick<Sheet, 'id' | 'number'>[];
}): Promise<{movements: Movement[]; nextBefore: string | null} | {error: string}> {
  const limit = args.limit ?? 100;
  const {data, error} = await supabase
    .from('movements')
    .select(MOVE_COLS)
    .eq('godown_id', args.godownId)
    .lt('created_at', args.beforeIso)
    .order('created_at', {ascending: false})
    .limit(limit);
  if (error) {
    return {error: translateError(error, currentLang())};
  }
  const rows = ((data || []) as MoveRow[]).map(mrow =>
    mapMovement(mrow, args.sheets),
  );
  const nextBefore =
    rows.length === limit
      ? ((data as MoveRow[])[rows.length - 1]?.created_at ?? null)
      : null;
  return {movements: rows, nextBefore};
}
