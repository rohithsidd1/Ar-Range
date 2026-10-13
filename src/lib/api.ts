import type {
  AppNotification,
  BacklogItem,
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
  translateError,
  serverErrorCode,
  errorDetails,
  mapBacklogItem,
  mapCatalogRequest,
  mapMovement,
  mapNotification,
  mapRack,
  mapSheet,
  mapSheetIssue,
  mapSheetLine,
  mapSku,
} from './cloud';
import {supabase} from './supabase';
import {ADMIN_FUNCTIONS} from './env';
import {currentLang} from '../i18n/langStore';
import type {Lang} from '../store/persist';

export type ApiOk<T> = {ok: true; data: T};
export type ApiErr = {ok: false; error: string; code?: string | null; params?: ReturnType<typeof errorDetails>};
export type ApiResult<T> = ApiOk<T> | ApiErr;
export type ApiVoid = {ok: true} | ApiErr;

let RPC_TIMEOUT_MS = 15000;

// Test-only: shorten the rpc timeout so the timeout test stays fast.
export const setRpcTimeoutForTest = (ms: number): void => {
  RPC_TIMEOUT_MS = ms;
};

const first = <T>(data: unknown): T | null => {
  const rec = (Array.isArray(data) ? data[0] : data) as T | null;
  return rec ?? null;
};

type Ctx = {
  users: import('../store/types').User[];
  skuById: Record<string, string>;
};

export const emptyCtx: Ctx = {users: [], skuById: {}};

// A lost response must never hang a button. Reject after 15 s; the message
// maps to `No internet. Try again.` via translateError.
const withRpcTimeout = <T>(p: PromiseLike<T>): Promise<T> =>
  new Promise<T>((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error('Network timeout.')),
      RPC_TIMEOUT_MS,
    );
    p.then(
      v => {
        clearTimeout(timer);
        resolve(v);
      },
      e => {
        clearTimeout(timer);
        reject(e);
      },
    );
  });

// A `NOT_SIGNED_IN` code from any RPC means the session died between calls.
// Confirm with the server, then sign out so the app lands on Login.
// If the session is still live, the profile must be missing or disabled:
// flag the store so Login can say `This account is disabled. Ask admin.`
let accountDisabledHandler: (() => void) | null = null;

export const setAccountDisabledHandler = (fn: (() => void) | null): void => {
  accountDisabledHandler = fn;
};

export const handleAuthError = async (message: string): Promise<void> => {
  if (message.replace(/^P0001:\s*/i, '').trim() !== 'NOT_SIGNED_IN' &&
      !/^not signed in/i.test(message)) {
    return;
  }
  const {data} = await supabase.auth.getSession();
  if (!data.session) {
    await supabase.auth.signOut();
    return;
  }
  try {
    const {data: profile} = await supabase.rpc('current_profile');
    const row = (Array.isArray(profile) ? profile[0] : profile) as {
      active?: boolean;
      id?: string;
    } | null;
    if (!row?.id || row.active === false) {
      accountDisabledHandler?.();
      await supabase.auth.signOut();
      return;
    }
  } catch {
    // Keep the session; a transient profile read failure must not sign out.
  }
  await supabase.auth.signOut();
};

const rpc = async <T>(
  name: string,
  params: Record<string, unknown>,
): Promise<{data: T | null; error: string | null; code?: string | null; params?: ReturnType<typeof errorDetails>}> => {
  try {
    const {data, error} = (await withRpcTimeout(
      supabase.rpc(name, params) as PromiseLike<{
        data: unknown;
        error: {message?: string; code?: string; details?: string} | null;
      }>,
    )) as {data: unknown; error: {message?: string; code?: string; details?: string} | null};
    if (error) {
      void handleAuthError(error.message ?? '');
      if (__DEV__) {
        console.log(
          '[rpc-error]',
          name,
          JSON.stringify({message: error.message ?? null, code: error.code ?? null, details: error.details ?? null}),
        );
      }
      return {data: null, error: translateError(error, currentLang()), code: serverErrorCode(error), params: errorDetails(error.details)};
    }
    if (__DEV__ && (name === 'delete_draft' || name === 'poll_changes')) {
      console.log('[rpc-ok]', name, JSON.stringify(data)?.slice(0, 200) ?? 'null');
    }
    return {data: data as T | null, error: null};
  } catch (e) {
    const msg = e instanceof Error ? e.message : '';
    return {data: null, error: translateError({message: msg}, currentLang())};
  }
};

const callRow = async <T>(
  name: string,
  params: Record<string, unknown>,
  map: (rec: any) => T,
  fallback: string,
): Promise<ApiResult<T>> => {
  const res = await rpc<unknown>(name, params);
  if (res.error) {
    return {ok: false, error: res.error, code: res.code, params: res.params};
  }
  const rec = first<any>(res.data);
  if (!rec) {
    return {ok: false, error: fallback};
  }
  return {ok: true, data: map(rec)};
};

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

export async function addParcelLine(
  input: {
    sheet: string;
    sku: string;
    rack: string;
    qtyUnits: number;
    packMode: boolean;
    packQty: number;
    boxCount: number | null;
    parcelId: string;
    parcelExpected: number;
  },
  ctx: Ctx = emptyCtx,
): Promise<ApiResult<SheetLine>> {
  return callRow(
    'add_parcel_line',
    {
      p_sheet: input.sheet,
      p_sku: input.sku,
      p_rack: input.rack,
      p_qty_units: input.qtyUnits,
      p_pack_mode: input.packMode,
      p_pack_qty: input.packQty,
      p_box_count: input.boxCount,
      p_parcel_id: input.parcelId,
      p_parcel_expected: input.parcelExpected,
    },
    rec => mapSheetLine(rec, ctx.skuById[input.sku] || ''),
    'Could not add parcel line.',
  );
}

export async function sealParcel(input: {
  sheet: string;
  parcelId: string;
}): Promise<ApiVoid> {
  const res = await rpc<number>('seal_parcel', {
    p_sheet: input.sheet,
    p_parcel_id: input.parcelId,
  });
  if (res.error) {
    return {ok: false, error: res.error, code: res.code, params: res.params};
  }
  return {ok: true};
}

export async function removeSheetLine(input: {
  line: string;
}): Promise<ApiResult<SheetLine>> {
  return callRow(
    'remove_sheet_line',
    {p_line: input.line},
    rec => mapSheetLine(rec, ''),
    'Could not remove line.',
  );
}

export async function deleteDraft(input: {
  sheet: string;
}): Promise<ApiVoid> {
  const res = await rpc<void>('delete_draft', {p_sheet: input.sheet});
  if (res.error) {
    return {ok: false, error: res.error, code: res.code, params: res.params};
  }
  return {ok: true};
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
    closeToken?: string | null;
  },
): Promise<ApiResult<SheetLine>> {
  return callRow(
    'confirm_line',
    {
      p_line: input.line,
      p_rack_token: input.rackToken,
      p_counted_qty: input.countedQty,
      p_fill_level: input.fillLevel,
      p_item_barcode: input.itemBarcode ?? null,
      p_close_token: input.closeToken ?? null,
    },
    rec => mapSheetLine(rec, ''),
    'Could not confirm line.',
  );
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
    rackIds: string[];
    name?: string | null;
    skuCode?: string | null;
    packQty?: number | null;
  },
): Promise<ApiResult<Sku>> {
  return callRow(
    'approve_catalog_request',
    {
      p_request: input.request,
      p_rack_ids: input.rackIds,
      p_name: input.name ?? null,
      p_sku_code: input.skuCode ?? null,
      p_pack_qty: input.packQty ?? null,
    },
    rec => mapSku(rec),
    'Could not approve item.',
  );
}

export async function createSku(
  input: {
    barcode: string;
    name: string;
    skuCode?: string | null;
    packQty?: number;
    rackIds: string[];
  },
): Promise<ApiResult<Sku>> {
  return callRow(
    'create_sku',
    {
      p_barcode: input.barcode,
      p_name: input.name,
      p_sku_code: input.skuCode ?? null,
      p_pack_qty: input.packQty ?? 1,
      p_rack_ids: input.rackIds,
    },
    rec => mapSku(rec),
    'Could not create item.',
  );
}

export async function setSkuRacks(input: {
  sku: string;
  rackIds: string[];
}): Promise<ApiVoid> {
  const res = await rpc<void>('set_sku_racks', {
    p_sku: input.sku,
    p_rack_ids: input.rackIds,
  });
  if (res.error) {
    return {ok: false, error: res.error, code: res.code, params: res.params};
  }
  return {ok: true};
}

export async function requestRack(input: {
  sku: string;
  reason: string;
  scope: 'one_time' | 'permanent';
  sheet?: string | null;
  proposedRack?: string | null;
}): Promise<ApiVoid> {
  const res = await rpc<void>('request_rack', {
    p_sku: input.sku,
    p_reason: input.reason,
    p_scope: input.scope,
    p_sheet: input.sheet ?? null,
    p_proposed_rack: input.proposedRack ?? null,
  });
  if (res.error) {
    return {ok: false, error: res.error, code: res.code, params: res.params};
  }
  return {ok: true};
}

export async function approveRackRequest(input: {
  request: string;
  rack: string;
  scope: 'one_time' | 'permanent';
}): Promise<ApiVoid> {
  const res = await rpc<void>('approve_rack_request', {
    p_request: input.request,
    p_rack: input.rack,
    p_scope: input.scope,
  });
  if (res.error) {
    return {ok: false, error: res.error, code: res.code, params: res.params};
  }
  return {ok: true};
}

export async function rejectRackRequest(input: {
  request: string;
  reason: string;
}): Promise<ApiVoid> {
  const res = await rpc<void>('reject_rack_request', {
    p_request: input.request,
    p_reason: input.reason,
  });
  if (res.error) {
    return {ok: false, error: res.error, code: res.code, params: res.params};
  }
  return {ok: true};
}

export async function receiveBacklog(
  input: {item: string},
): Promise<ApiResult<BacklogItem>> {
  return callRow(
    'receive_backlog',
    {p_item: input.item},
    rec => mapBacklogItem(rec),
    'Could not receive backlog.',
  );
}

export async function claimBacklogDesk(
  input: {item: string},
): Promise<ApiResult<BacklogItem>> {
  return callRow(
    'claim_backlog_desk',
    {p_item: input.item},
    rec => mapBacklogItem(rec),
    'Could not mark kept at desk.',
  );
}

export async function addBacklogLine(
  input: {
    sheet: string;
    item: string;
    rack: string;
    qtyUnits: number;
  },
  ctx: Ctx = emptyCtx,
): Promise<ApiResult<SheetLine>> {
  return callRow(
    'add_backlog_line',
    {
      p_sheet: input.sheet,
      p_item: input.item,
      p_rack: input.rack,
      p_qty_units: input.qtyUnits,
    },
    rec => mapSheetLine(rec, ctx.skuById[rec.sku_id] || ''),
    'Could not add backlog line.',
  );
}

export async function writeOffBacklog(
  input: {item: string; qty: number; reason: string},
): Promise<ApiResult<BacklogItem>> {
  return callRow(
    'write_off_backlog',
    {p_item: input.item, p_qty: input.qty, p_reason: input.reason},
    rec => mapBacklogItem(rec),
    'Could not write off backlog.',
  );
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
  return callRow(
    'set_rack_fill',
    {p_rack: input.rack, p_level: input.level},
    rec => mapRack(rec),
    'Could not set fill level.',
  );
}

export async function rotateRackQr(
  input: {rack: string},
): Promise<ApiResult<Rack>> {
  return callRow(
    'rotate_rack_qr',
    {p_rack: input.rack},
    rec => mapRack(rec),
    'Could not rotate QR.',
  );
}

export async function adjustStock(input: {
  rack: string;
  sku: string;
  newQty: number;
  reason: string;
}): Promise<ApiResult<import('../store/types').Movement>> {
  return callRow(
    'adjust_stock',
    {
      p_rack: input.rack,
      p_sku: input.sku,
      p_new_qty: input.newQty,
      p_reason: input.reason,
    },
    rec =>
      mapMovement(
        {
          ...rec,
          sku_name: rec.sku_name ?? rec.name,
          rack_code: rec.rack_code ?? rec.rack,
          qty_before: rec.qty_before ?? rec.before,
          qty_after: rec.qty_after ?? rec.after,
          actor_name: rec.actor_name ?? rec.actor,
          created_at: rec.created_at ?? new Date().toISOString(),
        },
        [],
      ),
    'Could not adjust stock.',
  );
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
  if (error) return {ok: false, error: translateError(error, currentLang())};
  if (!data) return {ok: false, error: 'Could not save photo.'};
  return {ok: true, data: mapSku(data)};
}

export async function markNotificationsRead(
  input: {ids?: number[] | null} = {},
): Promise<ApiResult<number>> {
  const res = await rpc<number>('mark_notifications_read', {
    p_ids: input.ids ?? null,
  });
  if (res.error) {
    return {ok: false, error: res.error};
  }
  const n = typeof res.data === 'number' ? res.data : 0;
  return {ok: true, data: n};
}

export async function registerDeviceToken(input: {
  token: string;
  platform: string;
}): Promise<ApiVoid> {
  const res = await rpc<void>('register_device_token', {
    p_token: input.token,
    p_platform: input.platform,
  });
  if (res.error) {
    return {ok: false, error: res.error};
  }
  return {ok: true};
}

export async function unregisterDeviceToken(input: {
  token: string;
}): Promise<ApiVoid> {
  const res = await rpc<void>('unregister_device_token', {
    p_token: input.token,
  });
  if (res.error) {
    return {ok: false, error: res.error};
  }
  return {ok: true};
}

export async function setMyLang(input: {
  lang: Lang;
}): Promise<ApiVoid> {
  const res = await rpc<void>('set_my_lang', {
    p_lang: input.lang,
  });
  if (res.error) {
    return {ok: false, error: res.error};
  }
  return {ok: true};
}

type FunctionsHttpError = {name: string; context: {json: () => Promise<{error?: string; params?: Record<string, string | number | null | undefined>} | null>}; message?: string};

const functionsError = async (error: unknown, lang: Lang): Promise<ApiErr> => {
  const http = error as Partial<FunctionsHttpError> | null;
  if (http && http.name === 'FunctionsHttpError' && http.context && typeof http.context.json === 'function') {
    try {
      const body = await http.context.json();
      if (body && typeof body.error === 'string' && body.error) {
        return {ok: false, error: translateError({message: body.error}, lang), code: body.error, params: body.params as ApiErr['params']};
      }
    } catch {
      // Fall through to the generic mapping below.
    }
  }
  const message = error instanceof Error ? error.message : (error as {message?: string} | null)?.message ?? '';
  void handleAuthError(message);
  return {ok: false, error: translateError({message}, lang)};
};

// Do not flip ADMIN_FUNCTIONS here. Deploy supabase/functions/admin-users first, then flip it.
export async function createStaff(input: {
  name: string;
  email: string;
  password: string;
  template: string;
}): Promise<ApiResult<string>> {
  if (ADMIN_FUNCTIONS) {
    try {
      const {data, error} = await withRpcTimeout(
        supabase.functions.invoke('admin-users', {
          body: {
            action: 'create',
            p_name: input.name,
            p_email: input.email,
            p_password: input.password,
            p_template: input.template,
          },
        }) as PromiseLike<{data: unknown; error: {message?: string} | null}>,
      );
      if (error) {
        return functionsError(error, currentLang());
      }
      const id = typeof data === 'string' ? data : (data as {id?: string})?.id;
      if (!id || typeof id !== 'string') return {ok: false, error: 'Could not create user.'};
      return {ok: true, data: id};
    } catch (e) {
      return functionsError(e, currentLang());
    }
  }
  const res = await rpc<string>('create_staff', {
    p_name: input.name,
    p_email: input.email,
    p_password: input.password,
    p_template: input.template,
  });
  if (res.error) return {ok: false, error: res.error};
  const id = first<string>(res.data);
  if (!id) return {ok: false, error: 'Could not create user.'};
  return {ok: true, data: id};
}

export async function resetStaffPassword(input: {
  user: string;
  password: string;
}): Promise<ApiVoid> {
  if (ADMIN_FUNCTIONS) {
    try {
      const {error} = await withRpcTimeout(
        supabase.functions.invoke('admin-users', {
          body: {action: 'reset', p_user: input.user, p_password: input.password},
        }) as PromiseLike<{data: unknown; error: {message?: string} | null}>,
      );
      if (error) {
        return functionsError(error, currentLang());
      }
      return {ok: true};
    } catch (e) {
      return functionsError(e, currentLang());
    }
  }
  const res = await rpc<void>('reset_staff_password', {
    p_user: input.user,
    p_password: input.password,
  });
  if (res.error) return {ok: false, error: res.error};
  return {ok: true};
}

export type PollDeltaJson = {
  sheets: unknown[];
  lines: unknown[];
  issues: unknown[];
  requests: unknown[];
  rack_requests: unknown[];
  backlog: unknown[];
  notifications: unknown[];
  stock: unknown[];
  pickers: unknown[];
  server_time: string;
};

export async function pollChanges(input: {since: string}): Promise<ApiResult<PollDeltaJson>> {
  const res = await rpc<PollDeltaJson>('poll_changes', {p_since: input.since});
  if (res.error) {
    return {ok: false, error: res.error, code: res.code, params: res.params};
  }
  if (!res.data || typeof res.data !== 'object') {
    return {ok: false, error: 'Could not reach the godown.'};
  }
  return {ok: true, data: res.data};
}

export {mapNotification};
export type {AppNotification};
