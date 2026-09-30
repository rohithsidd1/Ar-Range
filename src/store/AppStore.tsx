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
import {
  friendlyError,
  loadGodown,
  loadSheets,
  snapshotSummary,
  type GodownSnapshot,
} from '../lib/cloud';
import {supabase} from '../lib/supabase';
import {clearToken, initPush} from '../push/push';
import type {PushData} from '../push/routing';
import {vibrateLight} from '../utils/haptics';
import {
  clearLegacyInventory,
  loadPrefs,
  savePrefs,
  clockLabel,
  stamp,
  todayLabel,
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
  Movement,
  Permission,
  PickerStatus,
  Rack,
  Sheet,
  SheetIssue,
  Sku,
  StockMap,
  User,
} from './types';
import type {CountMode} from './persist';
import {makeAdminActions} from './actions/admin';
import {makeCatalogActions} from './actions/catalog';
import {type ActionCtx, type Snapshot} from './actions/ctx';
import {makeMiscActions} from './actions/misc';
import {makeSheetActions} from './actions/sheets';

export {clockLabel, todayLabel};
export type {AppStore} from './types';
import type {AppStore} from './types';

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

const Ctx = createContext<AppStore | null>(null);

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
  const [pendingRoute, setPendingRoute] = useState<PushData | null>(null);
  const pushTokenRef = useRef<string | null>(null);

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

  const hasSyncedOnce = useRef(false);

  const sayToast = useCallback((t: string) => {
    setToast(t);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2600);
  }, []);

  const announceNewNotifications = useCallback(
    (next: AppNotification[]) => {
      const prevIds = new Set(snap.current.notifications.map(n => n.id));
      const fresh = next.filter(n => !n.readAt && !prevIds.has(n.id));
      const firstSync = !hasSyncedOnce.current;
      hasSyncedOnce.current = true;
      if (firstSync || fresh.length === 0) return;
      vibrateLight();
      if (fresh.length === 1) {
        sayToast(
          fresh[0].body
            ? `${fresh[0].title} · ${fresh[0].body}`
            : fresh[0].title,
        );
      } else {
        sayToast(`${fresh.length} new notifications`);
      }
    },
    [sayToast],
  );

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
        announceNewNotifications(loaded.data.notifications);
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
  }, [announceNewNotifications]);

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
        announceNewNotifications(loaded.notifications);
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
  }, [announceNewNotifications]);

  const startPush = useCallback(() => {
    void initPush({
      onToken: token => {
        pushTokenRef.current = token;
        void api.registerDeviceToken({token, platform: 'android'});
      },
      onMessage: () => {
        void refreshSheets();
      },
      onOpen: data => {
        setPendingRoute({
          kind: data.kind ?? '',
          sheetId: data.sheetId,
          lineId: data.lineId,
          issueId: data.issueId,
          requestId: data.requestId,
        });
      },
    });
  }, [refreshSheets]);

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
    setPendingRoute(null);
    pushTokenRef.current = null;
    setLastUsedRack('');
    setCloudBusy(false);
    setCloudSyncedAt(null);
    setCloudError(null);
    hasSyncedOnce.current = false;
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
          startPush();
        } else if (loaded.signOut) await supabase.auth.signOut();
      }
      if (live) setReady(true);
    })();
    return () => {
      live = false;
    };
  }, [startPush]);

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
    const say = (t: string) => {
      setToast(t);
      if (toastTimer.current) clearTimeout(toastTimer.current);
      toastTimer.current = setTimeout(() => setToast(null), 2600);
    };
    const now = () => stamp().time;

    const actx: ActionCtx = {
      snap,
      setters: {
        setSheets,
        setIssues,
        setRequests,
        setNotifications,
        setRacks,
        setSkus,
        setUsers,
        setAudit,
        setStock,
        setMovements,
      },
      refreshSheets,
      say,
    };
    const sheetActions = makeSheetActions(actx);
    const catalogActions = makeCatalogActions(actx);
    const miscActions = makeMiscActions(actx);
    const adminActions = makeAdminActions(actx);

    return {
      ready,
      godownName,
      godownId,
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
      pendingRoute,
      setPendingRoute,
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
        startPush();
        void supabase
          .from('profiles')
          .update({last_seen_at: new Date().toISOString()})
          .eq('id', loaded.data.meId);
        return null;
      },
      logout: async () => {
        const token = pushTokenRef.current;
        pushTokenRef.current = null;
        if (token) {
          await api.unregisterDeviceToken({token});
          await clearToken();
        }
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
      ...adminActions,
      ...sheetActions,
      ...catalogActions,
      ...miscActions,
      now,
    };
  },
    [
      ready,
      godownName,
      godownId,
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
      pendingRoute,
      lastUsedRack,
      countMode,
      cloudBusy,
      cloudSyncedAt,
      cloudError,
      refreshCloud,
      refreshSheets,
      startPush,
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
