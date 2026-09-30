import type {
  AppNotification,
  CatalogRequest,
  IssueKind,
  IssueResolution,
  Rack,
  Sheet,
  SheetIssue,
  SheetLine,
  SheetType,
  Sku,
} from '../store/types';

import {
  friendlyError,
  mapCatalogRequest,
  mapNotification,
  mapRack,
  mapSheet,
  mapSheetIssue,
  mapSheetLine,
  mapSku,
} from './cloud';
import {supabase} from './supabase';

export type ApiOk<T> = {ok: true; data: T};
export type ApiErr = {ok: false; error: string};
export type ApiResult<T> = ApiOk<T> | ApiErr;
export type ApiVoid = {ok: true} | ApiErr;

const first = <T>(data: unknown): T | null => {
  const rec = (Array.isArray(data) ? data[0] : data) as T | null;
  return rec ?? null;
};

const rpcError = (error: {message?: string; code?: string} | null, fallback: string) =>
  friendlyError(error, fallback);

async function callRow<T>(
  name: string,
  params: Record<string, unknown>,
  map: (rec: any) => T,
  fallback: string,
): Promise<ApiResult<T>> {
  const {data, error} = await supabase.rpc(name, params);
  if (error) return {ok: false, error: rpcError(error, fallback)};
  const rec = first<any>(data);
  if (!rec) return {ok: false, error: fallback};
  return {ok: true, data: map(rec)};
}

type Ctx = {
  users: import('../store/types').User[];
  skuById: Record<string, string>;
};

export const emptyCtx: Ctx = {users: [], skuById: {}};

export async function createSheet(
  input: {type: SheetType; note?: string},
  ctx: Ctx = emptyCtx,
): Promise<ApiResult<Sheet>> {
  return callRow(
    'create_sheet',
    {p_type: input.type, p_note: input.note ?? ''},
    rec => mapSheet(rec, ctx.users, ctx.skuById),
    'Could not create sheet.',
  );
}

export async function addSheetLine(
  input: {
    sheet: string;
    sku: string;
    rack: string;
    qtyUnits: number;
    packMode: boolean;
    packQty: number;
    boxCount: number | null;
  },
  ctx: Ctx = emptyCtx,
): Promise<ApiResult<SheetLine>> {
  return callRow(
    'add_sheet_line',
    {
      p_sheet: input.sheet,
      p_sku: input.sku,
      p_rack: input.rack,
      p_qty_units: input.qtyUnits,
      p_pack_mode: input.packMode,
      p_pack_qty: input.packQty,
      p_box_count: input.boxCount,
    },
    rec => mapSheetLine(rec, ctx.skuById[input.sku] || ''),
    'Could not add line.',
  );
}

export async function removeSheetLine(input: {
  line: string;
}): Promise<ApiResult<SheetLine>> {
  const {data, error} = await supabase.rpc('remove_sheet_line', {
    p_line: input.line,
  });
  if (error) return {ok: false, error: rpcError(error, 'Could not remove line.')};
  const rec = first<never>(data);
  if (!rec) return {ok: false, error: 'Could not remove line.'};
  return {ok: true, data: mapSheetLine(rec, '')};
}

export async function openSheet(
  input: {sheet: string},
  ctx: Ctx = emptyCtx,
): Promise<ApiResult<Sheet>> {
  return callRow(
    'open_sheet',
    {p_sheet: input.sheet},
    rec => mapSheet(rec, ctx.users, ctx.skuById),
    'Could not open sheet.',
  );
}

export async function assignSheet(
  input: {sheet: string; picker: string},
  ctx: Ctx = emptyCtx,
): Promise<ApiResult<Sheet>> {
  return callRow(
    'assign_sheet',
    {p_sheet: input.sheet, p_picker: input.picker},
    rec => mapSheet(rec, ctx.users, ctx.skuById),
    'Could not assign sheet.',
  );
}

export async function reassignSheet(
  input: {sheet: string; picker: string},
  ctx: Ctx = emptyCtx,
): Promise<ApiResult<Sheet>> {
  return callRow(
    'reassign_sheet',
    {p_sheet: input.sheet, p_picker: input.picker},
    rec => mapSheet(rec, ctx.users, ctx.skuById),
    'Could not reassign sheet.',
  );
}

export async function unassignSheet(
  input: {sheet: string},
  ctx: Ctx = emptyCtx,
): Promise<ApiResult<Sheet>> {
  return callRow(
    'unassign_sheet',
    {p_sheet: input.sheet},
    rec => mapSheet(rec, ctx.users, ctx.skuById),
    'Could not unassign sheet.',
  );
}

export async function cancelSheet(
  input: {sheet: string; reason: string},
  ctx: Ctx = emptyCtx,
): Promise<ApiResult<Sheet>> {
  return callRow(
    'cancel_sheet',
    {p_sheet: input.sheet, p_reason: input.reason},
    rec => mapSheet(rec, ctx.users, ctx.skuById),
    'Could not cancel sheet.',
  );
}

export async function confirmReceipt(
  input: {sheet: string},
  ctx: Ctx = emptyCtx,
): Promise<ApiResult<Sheet>> {
  return callRow(
    'confirm_receipt',
    {p_sheet: input.sheet},
    rec => mapSheet(rec, ctx.users, ctx.skuById),
    'Could not confirm receipt.',
  );
}

export async function confirmLine(
  input: {
    line: string;
    rackToken: string;
    countedQty: number;
    fillLevel: number;
    itemBarcode?: string | null;
  },
): Promise<ApiResult<SheetLine>> {
  const {data, error} = await supabase.rpc('confirm_line', {
    p_line: input.line,
    p_rack_token: input.rackToken,
    p_counted_qty: input.countedQty,
    p_fill_level: input.fillLevel,
    p_item_barcode: input.itemBarcode ?? null,
  });
  if (error) return {ok: false, error: rpcError(error, 'Could not confirm line.')};
  const rec = first<never>(data);
  if (!rec) return {ok: false, error: 'Could not confirm line.'};
  return {ok: true, data: mapSheetLine(rec, '')};
}

export async function raiseIssue(
  input: {
    line: string;
    kind: IssueKind;
    note?: string;
    voicePath?: string | null;
    countedQty?: number | null;
  },
  ctx: Ctx = emptyCtx,
): Promise<ApiResult<SheetIssue>> {
  return callRow(
    'raise_issue',
    {
      p_line: input.line,
      p_kind: input.kind,
      p_note: input.note ?? '',
      p_voice_path: input.voicePath ?? null,
      p_counted_qty: input.countedQty ?? null,
    },
    rec => mapSheetIssue(rec, ctx.users),
    'Could not raise problem.',
  );
}

export async function resolveIssue(
  input: {
    issue: string;
    resolution: IssueResolution;
    newRack?: string | null;
    note?: string;
    fillLevel?: number | null;
  },
  ctx: Ctx = emptyCtx,
): Promise<ApiResult<SheetIssue>> {
  return callRow(
    'resolve_issue',
    {
      p_issue: input.issue,
      p_resolution: input.resolution,
      p_new_rack: input.newRack ?? null,
      p_note: input.note ?? '',
      p_fill_level: input.fillLevel ?? null,
    },
    rec => mapSheetIssue(rec, ctx.users),
    'Could not resolve problem.',
  );
}

export async function requestCatalogItem(
  input: {
    barcode: string;
    name: string;
    skuCode?: string | null;
    packQty?: number;
    note?: string;
  },
  ctx: Ctx = emptyCtx,
): Promise<ApiResult<CatalogRequest>> {
  return callRow(
    'request_catalog_item',
    {
      p_barcode: input.barcode,
      p_name: input.name,
      p_sku_code: input.skuCode ?? null,
      p_pack_qty: input.packQty ?? 1,
      p_note: input.note ?? '',
    },
    rec => mapCatalogRequest(rec, ctx.users),
    'Could not request item.',
  );
}

export async function approveCatalogRequest(
  input: {
    request: string;
    name?: string | null;
    skuCode?: string | null;
    packQty?: number | null;
  },
): Promise<ApiResult<Sku>> {
  const {data, error} = await supabase.rpc('approve_catalog_request', {
    p_request: input.request,
    p_name: input.name ?? null,
    p_sku_code: input.skuCode ?? null,
    p_pack_qty: input.packQty ?? null,
  });
  if (error) return {ok: false, error: rpcError(error, 'Could not approve item.')};
  const rec = first<never>(data);
  if (!rec) return {ok: false, error: 'Could not approve item.'};
  return {ok: true, data: mapSku(rec)};
}

export async function rejectCatalogRequest(
  input: {request: string; reason: string},
  ctx: Ctx = emptyCtx,
): Promise<ApiResult<CatalogRequest>> {
  return callRow(
    'reject_catalog_request',
    {p_request: input.request, p_reason: input.reason},
    rec => mapCatalogRequest(rec, ctx.users),
    'Could not reject item.',
  );
}

export async function setRackFill(
  input: {rack: string; level: number},
): Promise<ApiResult<Rack>> {
  const {data, error} = await supabase.rpc('set_rack_fill', {
    p_rack: input.rack,
    p_level: input.level,
  });
  if (error) return {ok: false, error: rpcError(error, 'Could not set fill level.')};
  const rec = first<never>(data);
  if (!rec) return {ok: false, error: 'Could not set fill level.'};
  return {ok: true, data: mapRack(rec)};
}

export async function rotateRackQr(
  input: {rack: string},
): Promise<ApiResult<Rack>> {
  const {data, error} = await supabase.rpc('rotate_rack_qr', {
    p_rack: input.rack,
  });
  if (error) return {ok: false, error: rpcError(error, 'Could not rotate QR.')};
  const rec = first<never>(data);
  if (!rec) return {ok: false, error: 'Could not rotate QR.'};
  return {ok: true, data: mapRack(rec)};
}

export async function updateSkuImage(
  input: {sku: string; path: string},
): Promise<ApiResult<Sku>> {
  const {data, error} = await supabase
    .from('skus')
    .update({image_path: input.path})
    .eq('id', input.sku)
    .select('id, barcode, sku_code, name, pack_qty, image_path')
    .single();
  if (error) return {ok: false, error: rpcError(error, 'Could not save photo.')};
  if (!data) return {ok: false, error: 'Could not save photo.'};
  return {ok: true, data: mapSku(data)};
}

export async function markNotificationsRead(
  input: {ids?: number[] | null} = {},
): Promise<ApiResult<number>> {
  const {data, error} = await supabase.rpc('mark_notifications_read', {
    p_ids: input.ids ?? null,
  });
  if (error) {
    return {ok: false, error: rpcError(error, 'Could not mark notifications.')};
  }
  const n = typeof data === 'number' ? data : 0;
  return {ok: true, data: n};
}

export async function registerDeviceToken(input: {
  token: string;
  platform: string;
}): Promise<ApiVoid> {
  const {error} = await supabase.rpc('register_device_token', {
    p_token: input.token,
    p_platform: input.platform,
  });
  if (error) return {ok: false, error: rpcError(error, 'Could not register device.')};
  return {ok: true};
}

export async function unregisterDeviceToken(input: {
  token: string;
}): Promise<ApiVoid> {
  const {error} = await supabase.rpc('unregister_device_token', {
    p_token: input.token,
  });
  if (error) {
    return {ok: false, error: rpcError(error, 'Could not unregister device.')};
  }
  return {ok: true};
}

export {mapNotification};
export type {AppNotification};
