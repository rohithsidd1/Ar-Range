import type {Dispatch, MutableRefObject, SetStateAction} from 'react';

import type {ApiResult} from '../../lib/api';
import {loadInventory, loadPeople} from '../../lib/cloud';
import type {
  AppNotification,
  ActionResult,
  BacklogItem,
  CatalogRequest,
  Movement,
  Permission,
  PickerStatus,
  Rack,
  RackRequest,
  Sheet,
  SheetIssue,
  Sku,
  StockMap,
  User,
} from '../types';

export interface Snapshot {
  meId: string | null;
  godownId: string | null;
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
  lastUsedRack: string;
}

export interface Setters {
  setSheets: Dispatch<SetStateAction<Sheet[]>>;
  setIssues: Dispatch<SetStateAction<SheetIssue[]>>;
  setRequests: Dispatch<SetStateAction<CatalogRequest[]>>;
  setRackRequests: Dispatch<SetStateAction<RackRequest[]>>;
  setBacklog: Dispatch<SetStateAction<BacklogItem[]>>;
  setNotifications: Dispatch<SetStateAction<AppNotification[]>>;
  setRacks: Dispatch<SetStateAction<Rack[]>>;
  setSkus: Dispatch<SetStateAction<Sku[]>>;
  setSkuRacks: Dispatch<SetStateAction<Record<string, Rack[]>>>;
  setRackOverrides: Dispatch<SetStateAction<Record<string, Record<string, Rack[]>>>>;
  setUsers: Dispatch<SetStateAction<User[]>>;
  setAudit: Dispatch<SetStateAction<string>>;
  setStock: Dispatch<SetStateAction<StockMap>>;
  setMovements: Dispatch<SetStateAction<Movement[]>>;
}

export interface ActionCtx {
  snap: MutableRefObject<Snapshot>;
  setters: Setters;
  refreshSheets: (opts?: {full?: boolean}) => Promise<string | null>;
  say: (t: string) => void;
}

export const upsertById = <T extends {id: string | number}>(
  prev: T[],
  row: T,
): T[] => {
  const i = prev.findIndex(x => x.id === row.id);
  if (i < 0) return [...prev, row];
  const next = [...prev];
  next[i] = row;
  return next;
};

export const apiCtxOf = (snap: Snapshot) => ({
  users: snap.users,
  skuById: Object.fromEntries(snap.skus.map(x => [x.id, x.code])),
});

export const permOf = (
  snap: Snapshot,
  p: Permission,
): string | null => {
  const actor = snap.users.find(u => u.id === snap.meId);
  if (!actor?.perms[p]) return `Missing ${p}.`;
  return null;
};

export const makeMergers = (
  snap: MutableRefObject<Snapshot>,
  setters: Setters,
) => {
  const mergeSheetRow = (row: Sheet) => {
    const merge = (prev: Sheet[]) => {
      const i = prev.findIndex(x => x.id === row.id);
      const kept =
        row.lines.length > 0 ? row : {...row, lines: prev[i]?.lines || []};
      if (i < 0) return [...prev, kept];
      const next = [...prev];
      next[i] = kept;
      return next;
    };
    setters.setSheets(merge);
    snap.current = {...snap.current, sheets: merge(snap.current.sheets)};
  };
  const mergeLineRow = (row: Sheet['lines'][number]) => {
    const merge = (prev: Sheet[]) =>
      prev.map(s =>
        s.id === row.sheetId ? {...s, lines: upsertById(s.lines, row)} : s,
      );
    setters.setSheets(merge);
    snap.current = {...snap.current, sheets: merge(snap.current.sheets)};
  };
  const mergeIssueRow = (row: SheetIssue) => {
    setters.setIssues(prev => upsertById(prev, row));
    snap.current = {
      ...snap.current,
      issues: upsertById(snap.current.issues, row),
    };
  };
  const mergeRequestRow = (row: CatalogRequest) => {
    setters.setRequests(prev => upsertById(prev, row));
    snap.current = {
      ...snap.current,
      requests: upsertById(snap.current.requests, row),
    };
  };
  const mergeRackRequestRow = (row: RackRequest) => {
    setters.setRackRequests(prev => upsertById(prev, row));
    snap.current = {
      ...snap.current,
      rackRequests: upsertById(snap.current.rackRequests, row),
    };
  };
  const mergeBacklogRow = (row: BacklogItem) => {
    setters.setBacklog(prev => upsertById(prev, row));
    snap.current = {
      ...snap.current,
      backlog: upsertById(snap.current.backlog, row),
    };
  };
  const mergeRackRow = (row: Rack) => {
    setters.setRacks(prev => upsertById(prev, row));
    snap.current = {
      ...snap.current,
      racks: upsertById(snap.current.racks, row),
    };
  };
  const mergeSkuRow = (row: Sku) => {
    setters.setSkus(prev => upsertById(prev, row));
    snap.current = {...snap.current, skus: upsertById(snap.current.skus, row)};
  };
  return {
    mergeSheetRow,
    mergeLineRow,
    mergeIssueRow,
    mergeRequestRow,
    mergeRackRequestRow,
    mergeBacklogRow,
    mergeRackRow,
    mergeSkuRow,
  };
};

export const sheetResult = async <
  T extends Sheet | Sheet['lines'][number] | SheetIssue | CatalogRequest,
>(
  res: ApiResult<T>,
  merge: (row: T) => void,
  refreshSheets: () => Promise<string | null>,
): Promise<string | null> => {
  if (!res.ok) return res.error;
  merge(res.data);
  void refreshSheets();
  return null;
};

export const sheetActionResult = async <
  T extends Sheet | Sheet['lines'][number] | SheetIssue | CatalogRequest,
>(
  res: ApiResult<T>,
  merge: (row: T) => void,
  refreshSheets: () => Promise<string | null>,
): Promise<ActionResult> => {
  if (!res.ok) return {error: res.error, code: res.code, params: res.params};
  merge(res.data);
  void refreshSheets();
  return {error: null};
};

export const refreshPeople = async (
  snap: MutableRefObject<Snapshot>,
  setters: Setters,
): Promise<string | null> => {
  const people = await loadPeople();
  if ('error' in people) return people.error;
  setters.setUsers(people.users);
  setters.setAudit(people.audit);
  snap.current = {...snap.current, users: people.users};
  return null;
};

export const refreshInventory = async (
  snap: MutableRefObject<Snapshot>,
  setters: Setters,
): Promise<void> => {
  const s = snap.current;
  if (!s.godownId) return;
  const inv = await loadInventory(s.godownId, s.racks, s.skus, s.sheets);
  if ('error' in inv) return;
  setters.setStock(inv.stock);
  setters.setMovements(inv.movements);
  snap.current = {...snap.current, stock: inv.stock, movements: inv.movements};
};
