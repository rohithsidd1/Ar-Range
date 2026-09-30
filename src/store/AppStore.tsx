import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {Platform} from 'react-native';

import * as api from '../lib/api';
import type {ApiResult} from '../lib/api';
import {
  friendlyError,
  loadGodown,
  loadInventory,
  loadPeople,
  loadSheets,
  mapRack,
  mapSku,
  snapshotSummary,
  toDbTemplate,
  type GodownSnapshot,
  type StockMap,
} from '../lib/cloud';
import {supabase} from '../lib/supabase';
import {vibrateSuccess} from '../utils/haptics';
import {
  clearLegacyInventory,
  loadPrefs,
  savePrefs,
  clockLabel,
  stamp,
  todayLabel,
  type CountMode,
} from './persist';
import {
  activeSheets,
  availableOn,
  freePickers as selFreePickers,
  incomingUnits,
  isPickerOnly as selIsPickerOnly,
  myActiveSheet as selMyActiveSheet,
  myDrafts as selMyDrafts,
  openIssues as selOpenIssues,
  pendingRequests as selPendingRequests,
  qtyCell,
  rackFillColor as selRackFillColor,
  racksHolding as selRacksHolding,
  recentSheets,
  reservedUnits,
  sheetDerived,
} from './selectors';
import type {
  ActionSheet,
  AppNotification,
  Banner,
  CatalogRequest,
  IssueKind,
  IssueResolution,
  Movement,
  Permission,
  PickerStatus,
  Rack,
  RoleTemplate,
  Sheet,
  SheetDerived,
  SheetIssue,
  SheetType,
  Sku,
  StockCell,
  User,
} from './types';

export {clockLabel, todayLabel};

export const PERMS: Array<[Permission, string]> = [
  ['stock_in', 'Open Stock In, scan onto a rack'],
  ['stock_out', 'Open Stock Out, deduct from a rack'],
  ['find_stock', 'Search where stock is'],
  ['view_history', 'Open History and movement detail'],
  ['create_sku', 'Create item on unknown inward scan'],
  ['edit_sku', 'Change name / pack qty / photo'],
  ['create_rack', 'Add racks'],
  ['edit_rack', 'Rename zone / note'],
  ['archive_rack', 'Archive an empty rack'],
  ['undo_own', 'Undo own last movement'],
  ['undo_any', 'Undo another user’s movement'],
  ['manage_users', 'Create users, reset password, disable'],
  ['manage_permissions', 'Give and take permission ticks'],
  ['create_sheet', 'Create inward / outward sheets'],
  ['assign_sheet', 'Assign, reassign, cancel sheets'],
  ['pick_sheet', 'Execute sheets at the rack (picker)'],
  ['confirm_receipt', 'Confirm outward trolley received'],
  ['approve_catalog', 'Approve or reject item requests'],
  ['resolve_issue', 'Resolve picker problems'],
  ['request_catalog', 'Request a new catalog item'],
];

interface Snapshot {
  meId: string | null;
  godownId: string | null;
  users: User[];
  racks: Rack[];
  skus: Sku[];
  stock: StockMap;
  movements: Movement[];
  sheets: Sheet[];
  issues: SheetIssue[];
  requests: CatalogRequest[];
  notifications: AppNotification[];
  pickers: PickerStatus[];
  lastUsedRack: string;
}

export interface AppStore {
  ready: boolean;
  godownName: string;
  meId: string | null;
  users: User[];
  racks: Rack[];
  skus: Sku[];
  stock: StockMap;
  movements: Movement[];
  sheets: Sheet[];
  issues: SheetIssue[];
  requests: CatalogRequest[];
  notifications: AppNotification[];
  pickers: PickerStatus[];
  incomingUnits: number;
  reservedUnits: number;
  unreadCount: number;
  banner: Banner | null;
  actionSheet: ActionSheet | null;
  toast: string | null;
  audit: string;
  lastUsedRack: string;
  setLastUsedRack: (code: string) => void;
  countMode: CountMode;
  setCountMode: (mode: CountMode) => void;
  me: User | null;
  can: (p: Permission) => boolean;
  cloudBusy: boolean;
  cloudSyncedAt: number | null;
  cloudError: string | null;
  refreshCloud: () => Promise<string | null>;
  refreshSheets: () => Promise<string | null>;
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
  isPickerOnly: () => boolean;
  availableOn: (rackCode: string, skuCode: string) => number;
  racksHolding: (skuCode: string) => Rack[];
  rackFillColor: (level: number) => 'green' | 'orange' | 'red';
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
  }) => Promise<string | null>;
  updateSku: (input: {
    id: string;
    name: string;
    pack: number;
  }) => Promise<string | null>;
  applyTemplate: (userId: string, template: RoleTemplate) => Promise<string | null>;
  togglePerm: (userId: string, key: Permission) => Promise<string | null>;
  createSheet: (input: {type: SheetType; note?: string}) => Promise<string | null>;
  addSheetLine: (input: {
    sheet: string;
    sku: string;
    rack: string;
    qtyUnits: number;
    packMode: boolean;
    packQty: number;
    boxCount: number | null;
  }) => Promise<string | null>;
  removeSheetLine: (input: {line: string}) => Promise<string | null>;
  openSheet: (input: {sheet: string}) => Promise<string | null>;
  assignSheet: (input: {sheet: string; picker: string}) => Promise<string | null>;
  reassignSheet: (input: {sheet: string; picker: string}) => Promise<string | null>;
  unassignSheet: (input: {sheet: string}) => Promise<string | null>;
  cancelSheet: (input: {sheet: string; reason: string}) => Promise<string | null>;
  confirmReceipt: (input: {sheet: string}) => Promise<string | null>;
  confirmLine: (input: {
    line: string;
    rackToken: string;
    countedQty: number;
    fillLevel: number;
    itemBarcode?: string | null;
  }) => Promise<string | null>;
  raiseIssue: (input: {
    line: string;
    kind: IssueKind;
    note?: string;
    voicePath?: string | null;
    countedQty?: number | null;
  }) => Promise<string | null>;
  resolveIssue: (input: {
    issue: string;
    resolution: IssueResolution;
    newRack?: string | null;
    note?: string;
    fillLevel?: number | null;
  }) => Promise<string | null>;
  requestCatalogItem: (input: {
    barcode: string;
    name: string;
    skuCode?: string | null;
    packQty?: number;
    note?: string;
  }) => Promise<string | null>;
  approveCatalogRequest: (input: {
    request: string;
    name?: string | null;
    skuCode?: string | null;
    packQty?: number | null;
  }) => Promise<string | null>;
  rejectCatalogRequest: (input: {
    request: string;
    reason: string;
  }) => Promise<string | null>;
  setRackFill: (input: {rack: string; level: number}) => Promise<string | null>;
  rotateRackQr: (input: {rack: string}) => Promise<string | null>;
  markNotificationsRead: (input?: {ids?: number[] | null}) => Promise<string | null>;
  registerDeviceToken: (input: {token: string; platform: string}) => Promise<string | null>;
  unregisterDeviceToken: (input: {token: string}) => Promise<string | null>;
  now: () => string;
}

const Ctx = createContext<AppStore | null>(null);

const upsertById = <T extends {id: string | number}>(prev: T[], row: T): T[] => {
  const i = prev.findIndex(x => x.id === row.id);
  if (i < 0) return [...prev, row];
  const next = [...prev];
  next[i] = row;
  return next;
};

export const AppStoreProvider: React.FC<{children: React.ReactNode}> = ({
  children,
}) => {
  const [ready, setReady] = useState(false);
  const [godownName, setGodownNameState] = useState('');
  const [godownId, setGodownId] = useState<string | null>(null);
  const [meId, setMeId] = useState<string | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [racks, setRacks] = useState<Rack[]>([]);
  const [skus, setSkus] = useState<Sku[]>([]);
  const [stock, setStock] = useState<StockMap>({});
  const [movements, setMovements] = useState<Movement[]>([]);
  const [sheets, setSheets] = useState<Sheet[]>([]);
  const [issues, setIssues] = useState<SheetIssue[]>([]);
  const [requests, setRequests] = useState<CatalogRequest[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [pickers, setPickers] = useState<PickerStatus[]>([]);
  const [banner, setBanner] = useState<Banner | null>(null);
  const [actionSheet, setActionSheet] = useState<ActionSheet | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [audit, setAudit] = useState('No permission changes yet.');
  const [lastUsedRack, setLastUsedRack] = useState('');
  const [countMode, setCountMode] = useState<CountMode>('unit');
  const [cloudBusy, setCloudBusy] = useState(false);
  const [cloudSyncedAt, setCloudSyncedAt] = useState<number | null>(null);
  const [cloudError, setCloudError] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const liveSummaryRef = useRef('Live. No snapshot yet.');
  const refreshGen = useRef(0);
  const refreshInflight = useRef<Promise<string | null> | null>(null);
  const sheetsGen = useRef(0);
  const sheetsInflight = useRef<Promise<string | null> | null>(null);
  const pendingPushToken = useRef<string | null>(null);

  const snap = useRef<Snapshot>(null as unknown as Snapshot);
  snap.current = {
    meId,
    godownId,
    users,
    racks,
    skus,
    stock,
    movements,
    sheets,
    issues,
    requests,
    notifications,
    pickers,
    lastUsedRack,
  };

  const applySnapshot = (data: GodownSnapshot) => {
    setMeId(data.meId);
    setGodownId(data.godownId);
    setGodownNameState(data.godownName);
    setUsers(data.users);
    setRacks(data.racks);
    setSkus(data.skus);
    setStock(data.stock);
    setMovements(data.movements);
    setSheets(data.sheets);
    setIssues(data.issues);
    setRequests(data.requests);
    setNotifications(data.notifications);
    setPickers(data.pickers);
    setAudit(data.audit);
    liveSummaryRef.current = snapshotSummary(data);
    snap.current = {
      ...snap.current,
      meId: data.meId,
      godownId: data.godownId,
      users: data.users,
      racks: data.racks,
      skus: data.skus,
      stock: data.stock,
      movements: data.movements,
      sheets: data.sheets,
      issues: data.issues,
      requests: data.requests,
      notifications: data.notifications,
      pickers: data.pickers,
    };
  };
  const applyRef = useRef(applySnapshot);
  applyRef.current = applySnapshot;

  const maybeRegisterPushToken = () => {
    const t = pendingPushToken.current;
    if (!t || !snap.current.meId) return;
    pendingPushToken.current = null;
    void api.registerDeviceToken({
      token: t,
      platform: Platform.OS === 'ios' ? 'ios' : 'android',
    });
  };

  const refreshCloud = useCallback(async () => {
    if (!snap.current.meId) return 'Not signed in.';
    if (refreshInflight.current) return refreshInflight.current;
    const gen = ++refreshGen.current;
    const run = (async () => {
      setCloudBusy(true);
      setCloudError(null);
      try {
        const loaded = await loadGodown();
        if (gen !== refreshGen.current) return null;
        if (!loaded.ok) {
          setCloudError(loaded.error);
          return loaded.error;
        }
        applyRef.current(loaded.data);
        setCloudSyncedAt(Date.now());
        setCloudError(null);
        return null;
      } catch {
        if (gen !== refreshGen.current) return null;
        const msg = 'Could not reach the godown.';
        setCloudError(msg);
        return msg;
      } finally {
        if (gen === refreshGen.current) {
          setCloudBusy(false);
          refreshInflight.current = null;
        }
      }
    })();
    refreshInflight.current = run;
    return run;
  }, []);

  const refreshSheets = useCallback(async () => {
    const s = snap.current;
    if (!s.meId || !s.godownId) return 'Not signed in.';
    if (sheetsInflight.current) return sheetsInflight.current;
    const gen = ++sheetsGen.current;
    const run = (async () => {
      try {
        const loaded = await loadSheets({
          godownId: s.godownId as string,
          meId: s.meId as string,
          users: s.users,
          racks: s.racks,
          skus: s.skus,
        });
        if (gen !== sheetsGen.current) return null;
        if ('error' in loaded) return loaded.error;
        setSheets(loaded.sheets);
        setIssues(loaded.issues);
        setRequests(loaded.requests);
        setNotifications(loaded.notifications);
        setPickers(loaded.pickers);
        setStock(loaded.stock);
        snap.current = {
          ...snap.current,
          sheets: loaded.sheets,
          issues: loaded.issues,
          requests: loaded.requests,
          notifications: loaded.notifications,
          pickers: loaded.pickers,
          stock: loaded.stock,
        };
        setCloudSyncedAt(Date.now());
        return null;
      } catch {
        if (gen !== sheetsGen.current) return null;
        return 'Could not reach the godown.';
      } finally {
        if (gen === sheetsGen.current) sheetsInflight.current = null;
      }
    })();
    sheetsInflight.current = run;
    return run;
  }, []);

  const resetLocal = () => {
    setMeId(null);
    setGodownId(null);
    setGodownNameState('');
    setUsers([]);
    setRacks([]);
    setSkus([]);
    setStock({});
    setMovements([]);
    setSheets([]);
    setIssues([]);
    setRequests([]);
    setNotifications([]);
    setPickers([]);
    setBanner(null);
    setActionSheet(null);
    setAudit('No permission changes yet.');
    setLastUsedRack('');
    setCloudBusy(false);
    setCloudSyncedAt(null);
    setCloudError(null);
    liveSummaryRef.current = 'Live. No snapshot yet.';
  };

  useEffect(() => {
    let live = true;
    (async () => {
      await clearLegacyInventory();
      const prefs = await loadPrefs();
      if (!live) return;
      setLastUsedRack(prefs.lastUsedRack);
      setCountMode(prefs.countMode);
      const {data} = await supabase.auth.getSession();
      if (data.session) {
        const loaded = await loadGodown();
        if (!live) return;
        if (loaded.ok) {
          applySnapshot(loaded.data);
          setCloudSyncedAt(Date.now());
          maybeRegisterPushToken();
        } else if (loaded.signOut) await supabase.auth.signOut();
      }
      if (live) setReady(true);
    })();
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    savePrefs({lastUsedRack, countMode});
  }, [ready, lastUsedRack, countMode]);

  const value = useMemo<AppStore>(() => {
    const me = users.find(u => u.id === meId) ?? null;
    const can = (p: Permission) => !!(me && me.perms[p]);
    const qty = (rack: string, code: string) => qtyCell(stock, rack, code);
    const rackUnits = (code: string) =>
      Object.values(stock[code] || {}).reduce((a, b) => a + (b?.onHand || 0), 0);
    const rackSkus = (code: string) =>
      Object.values(stock[code] || {}).filter(v => (v?.onHand || 0) > 0).length;
    const totalOf = (code: string) =>
      racks.reduce((n, r) => n + (stock[r.code]?.[code]?.onHand || 0), 0);
    const racksWith = (code: string) =>
      racks.filter(r => (stock[r.code]?.[code]?.onHand || 0) > 0);
    const skuByCode = (code: string) => skus.find(s => s.code === code);
    const skuByBar = (barcode: string) => skus.find(s => s.barcode === barcode);
    const sheetResult = async <
      T extends Sheet | Sheet['lines'][number] | SheetIssue | CatalogRequest,
    >(
      res: ApiResult<T>,
      merge: (row: T) => void,
    ): Promise<string | null> => {
      if (!res.ok) return res.error;
      merge(res.data);
      void refreshSheets();
      return null;
    };
    const say = (t: string) => {
    setToast(t);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2600);
    };
    const now = () => stamp().time;

    const apiCtx = () => {
      const s = snap.current;
      return {
        users: s.users,
        skuById: Object.fromEntries(s.skus.map(x => [x.id, x.code])),
      };
    };
    const permOf = (p: Permission): string | null => {
      const s = snap.current;
      const actor = s.users.find(u => u.id === s.meId);
      if (!actor?.perms[p]) return `Missing ${p}.`;
      return null;
    };
    const mergeSheetRow = (row: Sheet) => {
      const merge = (prev: Sheet[]) => {
        const i = prev.findIndex(x => x.id === row.id);
        const kept =
          row.lines.length > 0
            ? row
            : {...row, lines: prev[i]?.lines || []};
        if (i < 0) return [...prev, kept];
        const next = [...prev];
        next[i] = kept;
        return next;
      };
      setSheets(merge);
      snap.current = {...snap.current, sheets: merge(snap.current.sheets)};
    };
    const mergeLineRow = (row: Sheet['lines'][number]) => {
      const merge = (prev: Sheet[]) =>
        prev.map(s =>
          s.id === row.sheetId
            ? {...s, lines: upsertById(s.lines, row)}
            : s,
        );
      setSheets(merge);
      snap.current = {...snap.current, sheets: merge(snap.current.sheets)};
    };
    const mergeIssueRow = (row: SheetIssue) => {
      setIssues(prev => upsertById(prev, row));
      snap.current = {...snap.current, issues: upsertById(snap.current.issues, row)};
    };
    const mergeRequestRow = (row: CatalogRequest) => {
      setRequests(prev => upsertById(prev, row));
      snap.current = {
        ...snap.current,
        requests: upsertById(snap.current.requests, row),
      };
    };
    const mergeRackRow = (row: Rack) => {
      setRacks(prev => upsertById(prev, row));
      snap.current = {...snap.current, racks: upsertById(snap.current.racks, row)};
    };
    const mergeSkuRow = (row: Sku) => {
      setSkus(prev => upsertById(prev, row));
      snap.current = {...snap.current, skus: upsertById(snap.current.skus, row)};
    };

    const refreshInventory = async () => {
      const s = snap.current;
      if (!s.godownId) return;
      const inv = await loadInventory(s.godownId, s.racks, s.skus, s.sheets);
      if ('error' in inv) return;
      setStock(inv.stock);
      setMovements(inv.movements);
      snap.current = {...snap.current, stock: inv.stock, movements: inv.movements};
    };

    const refreshPeople = async () => {
      const people = await loadPeople();
      if ('error' in people) return people.error;
      setUsers(people.users);
      setAudit(people.audit);
      snap.current = {...snap.current, users: people.users};
      return null;
    };

    return {
      ready,
      godownName,
      meId,
      users,
      racks,
      skus,
      stock,
      movements,
      sheets,
      issues,
      requests,
      notifications,
      pickers,
      incomingUnits: incomingUnits(stock),
      reservedUnits: reservedUnits(stock),
      unreadCount: notifications.filter(n => !n.readAt).length,
      banner,
      actionSheet,
      toast,
      audit,
      lastUsedRack,
      setLastUsedRack,
      countMode,
      setCountMode,
      me,
      can,
      cloudBusy,
      cloudSyncedAt,
      cloudError,
      refreshCloud,
      refreshSheets,
      liveSummary: () => liveSummaryRef.current,
      login: async (email, password) => {
        const e = email.trim().toLowerCase();
        if (!e.includes('@')) return 'Email is required.';
        if (!password) return 'Password is required.';
        const {error} = await supabase.auth.signInWithPassword({
          email: e,
          password,
        });
        if (error) return friendlyError(error, 'Could not sign in.');
        const loaded = await loadGodown();
        if (!loaded.ok) {
          if (loaded.signOut) await supabase.auth.signOut();
          return loaded.error;
        }
        applySnapshot(loaded.data);
        setCloudSyncedAt(Date.now());
        setCloudError(null);
        maybeRegisterPushToken();
        void supabase
          .from('profiles')
          .update({last_seen_at: new Date().toISOString()})
          .eq('id', loaded.data.meId);
        return null;
      },
      logout: async () => {
        await supabase.auth.signOut();
        resetLocal();
      },
      setGodownName: async name => {
        const actor = snap.current.users.find(u => u.id === snap.current.meId);
        if (!actor?.perms.manage_users) return 'Missing manage_users.';
        const g = name.trim();
        if (!g) return 'Godown name is required.';
        const id = snap.current.godownId;
        if (!id) return 'Godown is missing.';
        const {error} = await supabase.from('godowns').update({name: g}).eq('id', id);
        if (error) return friendlyError(error, 'Could not save godown name.');
        setGodownNameState(g);
        return null;
      },
      qty,
      rackUnits,
      rackSkus,
      totalOf,
      racksWith,
      skuByCode,
      skuByBar,
      sheetById: id => sheets.find(s => s.id === id),
      linesFor: sheet => sheet.lines,
      derived: sheet => sheetDerived(sheet),
      activeSheets: () => activeSheets(sheets),
      recentSheets: () => recentSheets(sheets),
      myDrafts: () => selMyDrafts(sheets, meId),
      myActiveSheet: () => selMyActiveSheet(sheets, meId),
      freePickers: () => selFreePickers(pickers),
      openIssues: () => selOpenIssues(issues),
      pendingRequests: () => selPendingRequests(requests),
      isPickerOnly: () => selIsPickerOnly(me),
      availableOn: (rackCode, skuCode) => availableOn(stock, rackCode, skuCode),
      racksHolding: skuCode => selRacksHolding(racks, stock, skuCode),
      rackFillColor: level => selRackFillColor(level),
      setBanner,
      setActionSheet,
      say,
      addRack: async (code, zone, note) => {
        const actor = snap.current.users.find(u => u.id === snap.current.meId);
        if (!actor?.perms.create_rack) return 'Missing create_rack.';
        const c = code.trim().toUpperCase();
        if (!c) return 'Code is required.';
        if (snap.current.racks.some(r => r.code === c)) {
          return 'That rack code already exists.';
        }
        const id = snap.current.godownId;
        const owner = snap.current.meId;
        if (!id || !owner) return 'Not signed in.';
        const {data, error} = await supabase
          .from('racks')
          .insert({
            godown_id: id,
            code: c,
            zone: zone.trim(),
            note: note.trim(),
            created_by: owner,
          })
          .select('id, code, zone, note, fill_level, qr_token, fill_updated_at')
          .single();
        if (error) return friendlyError(error, 'Could not create rack.');
        const rack = mapRack(data);
        setRacks(prev => [...prev, rack]);
        snap.current = {...snap.current, racks: [...snap.current.racks, rack]};
        vibrateSuccess();
        say(`Rack ${c} created.`);
        return null;
      },
      updateRack: async (code, zone, note) => {
        const actor = snap.current.users.find(u => u.id === snap.current.meId);
        if (!actor?.perms.edit_rack) return 'Missing edit_rack.';
        const rack = snap.current.racks.find(r => r.code === code);
        if (!rack) return 'Unknown rack.';
        const {error} = await supabase
          .from('racks')
          .update({zone: zone.trim(), note: note.trim()})
          .eq('id', rack.id);
        if (error) return friendlyError(error, 'Could not save rack.');
        const next = snap.current.racks.map(r =>
          r.id === rack.id
            ? {...r, zone: zone.trim(), note: note.trim()}
            : r,
        );
        snap.current = {...snap.current, racks: next};
        setRacks(next);
        vibrateSuccess();
        say(`Rack ${code} saved.`);
        return null;
      },
      archiveRack: async code => {
        const actor = snap.current.users.find(u => u.id === snap.current.meId);
        if (!actor?.perms.archive_rack) return 'Missing archive_rack.';
        const rack = snap.current.racks.find(r => r.code === code);
        if (!rack) return 'Unknown rack.';
        const held = Object.values(snap.current.stock[code] || {}).reduce(
          (n, q) => n + (q?.onHand || 0),
          0,
        );
        if (held > 0) {
          return `Empty the rack before archive. ${held} units remain.`;
        }
        const {error} = await supabase.rpc('archive_rack', {p_rack_id: rack.id});
        if (error) return friendlyError(error, 'Could not archive rack.');
        const next = snap.current.racks.filter(r => r.id !== rack.id);
        snap.current = {...snap.current, racks: next};
        setRacks(next);
        vibrateSuccess();
        say(`Rack ${code} archived.`);
        return null;
      },
      addUser: async (name, email, password, template) => {
        const actor = snap.current.users.find(u => u.id === snap.current.meId);
        if (!actor?.perms.manage_users) return 'Missing manage_users.';
        const n = name.trim();
        const e = email.trim().toLowerCase();
        if (!n) return 'Name is required.';
        if (!e.includes('@')) return 'Email is required.';
        if (password.length < 6) {
          return 'Password must be at least 6 characters.';
        }
        if (snap.current.users.some(u => u.email === e)) {
          return 'That email already exists.';
        }
        const {error} = await supabase.rpc('create_staff', {
          p_name: n,
          p_email: e,
          p_password: password,
          p_template: toDbTemplate(template),
        });
        if (error) return friendlyError(error, 'Could not create user.');
        const peopleErr = await refreshPeople();
        if (peopleErr) return peopleErr;
        return null;
      },
      setUserActive: async (userId, active) => {
        const actor = snap.current.users.find(u => u.id === snap.current.meId);
        if (!actor?.perms.manage_users) return 'Missing manage_users.';
        if (userId === snap.current.meId && !active) {
          return 'You cannot disable yourself.';
        }
        const {error} = await supabase
          .from('profiles')
          .update({active})
          .eq('id', userId);
        if (error) return friendlyError(error, 'Could not update user.');
        return refreshPeople();
      },
      resetPassword: async (userId, password) => {
        const actor = snap.current.users.find(u => u.id === snap.current.meId);
        if (!actor?.perms.manage_users) return 'Missing manage_users.';
        if (password.length < 6) {
          return 'Password must be at least 6 characters.';
        }
        const {error} = await supabase.rpc('reset_staff_password', {
          p_user: userId,
          p_password: password,
        });
        if (error) return friendlyError(error, 'Could not reset password.');
        return null;
      },
      addSku: async ({barcode, name, code, pack}) => {
        const actor = snap.current.users.find(u => u.id === snap.current.meId);
        if (!actor?.perms.create_sku) return 'Missing create_sku.';
        const b = barcode.trim();
        const n = name.trim();
        const c = (code.trim() || b).toUpperCase();
        if (!b) return 'Barcode is required.';
        if (!n) return 'Name is required.';
        if (!pack || pack < 1) return 'Pack qty must be at least 1.';
        const s = snap.current;
        if (s.skus.some(x => x.barcode === b)) {
          return 'That barcode already exists.';
        }
        if (s.skus.some(x => x.code === c)) {
          return 'That SKU code already exists.';
        }
        if (!s.godownId || !s.meId) return 'Not signed in.';
        const {data, error} = await supabase
          .from('skus')
          .insert({
            godown_id: s.godownId,
            barcode: b,
            sku_code: c,
            name: n,
            pack_qty: pack,
            created_by: s.meId,
          })
          .select('id, barcode, sku_code, name, pack_qty, image_path')
          .single();
        if (error) return friendlyError(error, 'Could not create item.');
        const sku = mapSku(data);
        const next = [...s.skus, sku];
        snap.current.skus = next;
        setSkus(next);
        vibrateSuccess();
        say(`${n} saved to catalog.`);
        return null;
      },
      updateSku: async ({id, name, pack}) => {
        const actor = snap.current.users.find(u => u.id === snap.current.meId);
        if (!actor?.perms.edit_sku) return 'Missing edit_sku.';
        const n = name.trim();
        if (!n) return 'Name is required.';
        if (!pack || pack < 1) return 'Pack qty must be at least 1.';
        const {error} = await supabase
          .from('skus')
          .update({name: n, pack_qty: pack})
          .eq('id', id);
        if (error) return friendlyError(error, 'Could not save item.');
        const next = snap.current.skus.map(s =>
          s.id === id ? {...s, name: n, pack} : s,
        );
        snap.current.skus = next;
        setSkus(next);
        vibrateSuccess();
        say(`${n} saved.`);
        return null;
      },
      applyTemplate: async (userId, template) => {
        const s = snap.current;
        const actor = s.users.find(u => u.id === s.meId);
        if (!actor?.perms.manage_users) {
          say('You can apply a template only with manage_users.');
          return 'Missing manage_users.';
        }
        const {error} = await supabase.rpc('apply_role_template', {
          p_user: userId,
          p_template: toDbTemplate(template),
        });
        if (error) {
          const msg = friendlyError(error, 'Could not apply template.');
          say(msg);
          return msg;
        }
        return refreshPeople();
      },
      togglePerm: async (userId, key) => {
        const s = snap.current;
        const actor = s.users.find(u => u.id === s.meId);
        const target = s.users.find(u => u.id === userId);
        if (!target) return 'User missing.';
        const locked =
          target.template === 'Admin' ||
          (target.id === actor?.id && key === 'manage_users');
        if (locked) {
          const msg =
            target.template === 'Admin'
              ? 'Admin always has every permission.'
              : 'You cannot remove manage_users from yourself.';
          say(msg);
          return msg;
        }
        if (!actor?.perms.manage_permissions) {
          say('Only manage_permissions can flip individual ticks.');
          return 'Missing manage_permissions.';
        }
        const on = !!target.perms[key];
        const {error} = await supabase.rpc('set_permission', {
          p_user: userId,
          p_permission: key,
          p_granted: !on,
        });
        if (error) {
          const msg = friendlyError(error, 'Could not change permission.');
          say(msg);
          return msg;
        }
        return refreshPeople();
      },
      createSheet: async input => {
        const blocked = permOf('create_sheet');
        if (blocked) return blocked;
        return sheetResult(await api.createSheet(input, apiCtx()), mergeSheetRow);
      },
      addSheetLine: async input => {
        const blocked = permOf('create_sheet');
        if (blocked) return blocked;
        return sheetResult(await api.addSheetLine(input, apiCtx()), mergeLineRow);
      },
      removeSheetLine: async input => {
        const blocked = permOf('create_sheet');
        if (blocked) return blocked;
        return sheetResult(await api.removeSheetLine(input), mergeLineRow);
      },
      openSheet: async input => {
        const blocked = permOf('create_sheet');
        if (blocked) return blocked;
        return sheetResult(await api.openSheet(input, apiCtx()), mergeSheetRow);
      },
      assignSheet: async input => {
        const blocked = permOf('assign_sheet');
        if (blocked) return blocked;
        return sheetResult(await api.assignSheet(input, apiCtx()), mergeSheetRow);
      },
      reassignSheet: async input => {
        const blocked = permOf('assign_sheet');
        if (blocked) return blocked;
        return sheetResult(await api.reassignSheet(input, apiCtx()), mergeSheetRow);
      },
      unassignSheet: async input => {
        const blocked = permOf('assign_sheet');
        if (blocked) return blocked;
        return sheetResult(await api.unassignSheet(input, apiCtx()), mergeSheetRow);
      },
      cancelSheet: async input => {
        const s = snap.current;
        const actor = s.users.find(u => u.id === s.meId);
        if (!actor?.perms.create_sheet && !actor?.perms.assign_sheet) {
          return 'Missing assign_sheet.';
        }
        return sheetResult(await api.cancelSheet(input, apiCtx()), mergeSheetRow);
      },
      confirmReceipt: async input => {
        const blocked = permOf('confirm_receipt');
        if (blocked) return blocked;
        return sheetResult(await api.confirmReceipt(input, apiCtx()), mergeSheetRow);
      },
      confirmLine: async input => {
        const blocked = permOf('pick_sheet');
        if (blocked) return blocked;
        return sheetResult(await api.confirmLine(input), mergeLineRow);
      },
      raiseIssue: async input => {
        const blocked = permOf('pick_sheet');
        if (blocked) return blocked;
        return sheetResult(await api.raiseIssue(input, apiCtx()), mergeIssueRow);
      },
      resolveIssue: async input => {
        const blocked = permOf('resolve_issue');
        if (blocked) return blocked;
        return sheetResult(await api.resolveIssue(input, apiCtx()), mergeIssueRow);
      },
      requestCatalogItem: async input => {
        const s = snap.current;
        const actor = s.users.find(u => u.id === s.meId);
        if (!actor?.perms.request_catalog && !actor?.perms.create_sku) {
          return 'Missing request_catalog.';
        }
        return sheetResult(
          await api.requestCatalogItem(input, apiCtx()),
          mergeRequestRow,
        );
      },
      approveCatalogRequest: async input => {
        const blocked = permOf('approve_catalog');
        if (blocked) return blocked;
        const res = await api.approveCatalogRequest(input);
        if (!res.ok) return res.error;
        mergeSkuRow(res.data);
        void refreshSheets();
        void refreshInventory();
        return null;
      },
      rejectCatalogRequest: async input => {
        const blocked = permOf('approve_catalog');
        if (blocked) return blocked;
        return sheetResult(
          await api.rejectCatalogRequest(input, apiCtx()),
          mergeRequestRow,
        );
      },
      setRackFill: async input => {
        const blocked = permOf('edit_rack');
        if (blocked) return blocked;
        const res = await api.setRackFill(input);
        if (!res.ok) return res.error;
        mergeRackRow(res.data);
        return null;
      },
      rotateRackQr: async input => {
        const blocked = permOf('edit_rack');
        if (blocked) return blocked;
        const res = await api.rotateRackQr(input);
        if (!res.ok) return res.error;
        mergeRackRow(res.data);
        return null;
      },
      markNotificationsRead: async (input = {}) => {
        const res = await api.markNotificationsRead(input);
        if (!res.ok) return res.error;
        const at = new Date().toISOString();
        const mark = (prev: AppNotification[]) =>
          prev.map(n =>
            !n.readAt && (input.ids == null || input.ids.includes(n.id))
              ? {...n, readAt: at}
              : n,
          );
        setNotifications(mark);
        snap.current = {...snap.current, notifications: mark(snap.current.notifications)};
        return null;
      },
      registerDeviceToken: async input => {
        const res = await api.registerDeviceToken(input);
        if (!res.ok) return res.error;
        return null;
      },
      unregisterDeviceToken: async input => {
        const res = await api.unregisterDeviceToken(input);
        if (!res.ok) return res.error;
        return null;
      },
      now,
    };
  },
    [
      ready,
      godownName,
      meId,
      users,
      racks,
      skus,
      stock,
      movements,
      sheets,
      issues,
      requests,
      notifications,
      pickers,
      banner,
      actionSheet,
      toast,
      audit,
      lastUsedRack,
      countMode,
      cloudBusy,
      cloudSyncedAt,
      cloudError,
      refreshCloud,
      refreshSheets,
    ],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
};

export const useApp = () => {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useApp outside provider');
  return ctx;
};

export const moveTypeLabel = (type: Movement['type']) =>
  type === 'out' ? 'OUT' : type === 'adjust' ? 'ADJ' : 'IN';

export const moveQtyLabel = (m: Movement) =>
  `${m.type === 'out' ? '−' : '+'}${m.qty}`;
