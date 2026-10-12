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
  loadGodown,
  loadMovementsBefore,
  loadSheets,
  loadTodayCounts,
  mapPollDelta,
  snapshotSummary,
  type GodownSnapshot,
} from '../lib/cloud';
import {makeAuthActions} from './auth';
import {supabase} from '../lib/supabase';
import {initPush} from '../push/push';
import type {PushData} from '../push/routing';
import {tapLight} from '../platform';
import {
  loadPrefs,
  savePrefs,
  clockLabel,
  stamp,
  todayLabel,
} from './persist';
import {
  activeSheets,
  availableOn,
  awaitingDesk as selAwaitingDesk,
  freePickers as selFreePickers,
  heldItems as selHeldItems,
  incomingUnits,
  isPickerOnly as selIsPickerOnly,
  myActiveSheet as selMyActiveSheet,
  myDrafts as selMyDrafts,
  openIssues as selOpenIssues,
  overridesFor as selOverridesFor,
  pendingRequests as selPendingRequests,
  qtyCell,
  rackFillColor as selRackFillColor,
  racksFor as selRacksFor,
  racksHolding as selRacksHolding,
  remainingOf as selRemainingOf,
  isLinked as selIsLinked,
  recentSheets,
  reservedUnits,
  sheetDerived,
} from './selectors';
import type {
  ActionSheet,
  AppNotification,
  BacklogItem,
  Banner,
  CatalogRequest,
  Movement,
  Permission,
  PickerStatus,
  Rack,
  RackRequest,
  Sheet,
  SheetIssue,
  SheetLine,
  Sku,
  StockMap,
  User,
} from './types';
import {currentLang, setCurrentLang} from '../i18n/langStore';
import {tr} from '../i18n/dict';
import {renderNotification} from '../i18n/notifications';
import type {GoPlan} from '../navigation/go';
import {planForPushTarget} from '../push/routing';
import type {CountMode, Lang} from './persist';
import {makeAdminActions} from './actions/admin';
import {makeCatalogActions} from './actions/catalog';
import {type ActionCtx, type Snapshot} from './actions/ctx';
import {makeMiscActions} from './actions/misc';
import {makeSheetActions} from './actions/sheets';

export {clockLabel, todayLabel};
export type {AppStore} from './types';
import type {AppStore} from './types';


/**
 * THERE IS NO PERMISSION LIST HERE ANY MORE.
 *
 * `PERMS` used to map all twenty keys to a long sentence ("Open Stock In, scan
 * onto a rack"). Nothing rendered it — `26 — User detail` draws its three
 * groups with the frames' own short verb phrases (`invStrings.perm*`), which
 * is what a 16/22 row in a card wants — so the array was documentation that
 * had drifted from the screen, and three of its keys (`stock_in`, `stock_out`,
 * `undo_own`) are not even offered as ticks. The `Permission` union in
 * `store/types.ts` is the contract; the labels live in `screens/inventory/
 * strings.ts` next to the screen that prints them.
 */
/**
 * A toast's action: the word to print and the walk to run when it is tapped.
 * `plan` is a `GoPlan` rather than a screen name so the overlay never resolves
 * a route itself — `planForPushTarget` and `useGo` share one resolver.
 */
export type ToastAction = {label: string; plan: GoPlan};

type UiSlice = {
  toast: string | null;
  /** The pill's `View`, when the toast has a destination (`5 — In-app toast`). */
  toastAction: ToastAction | null;
  banner: Banner | null;
  actionSheet: ActionSheet | null;
  say: (t: string) => void;
  setBanner: (b: Banner | null) => void;
  setActionSheet: (s: ActionSheet | null) => void;
};

const DataCtx = createContext<Omit<AppStore, 'toast' | 'banner' | 'actionSheet'> | null>(
  null,
);
const UiCtx = createContext<UiSlice | null>(null);
type SessionSlice = Pick<AppStore, 'meId' | 'me' | 'can' | 'lang' | 'setLang' | 'ready' | 'godownName' | 'godownId' | 'sessionExpired' | 'accountDisabled' | 'login' | 'logout' | 'setGodownName' | 'pendingRoute' | 'setPendingRoute' | 'minVersion' | 'configNotice'>;
type CatalogSlice = Pick<AppStore, 'racks' | 'skus' | 'skuRacks' | 'rackOverrides' | 'stock' | 'movements' | 'qty' | 'rackUnits' | 'rackSkus' | 'totalOf' | 'racksWith' | 'skuByCode' | 'skuByBar' | 'racksFor' | 'isLinked' | 'overridesFor' | 'availableOn' | 'racksHolding' | 'rackFillColor' | 'incomingUnits' | 'reservedUnits' | 'todayCount' | 'refreshTodayCount' | 'hasMoreHistory' | 'loadingMore' | 'loadMoreMovements'>;
type WorkSlice = Pick<AppStore, 'sheets' | 'issues' | 'requests' | 'rackRequests' | 'backlog' | 'pickers' | 'notifications' | 'unreadCount' | 'atDeskUnits' | 'audit' | 'users' | 'sheetById' | 'linesFor' | 'derived' | 'activeSheets' | 'recentSheets' | 'myDrafts' | 'myActiveSheet' | 'freePickers' | 'openIssues' | 'pendingRequests' | 'pendingRackRequests' | 'awaitingDesk' | 'heldItems' | 'remainingOf' | 'isPickerOnly' | 'refreshCloud' | 'refreshSheets' | 'liveSummary' | 'cloudBusy' | 'cloudSyncedAt' | 'cloudError' | 'fetchSheetEvents' | 'lastUsedRack' | 'setLastUsedRack' | 'countMode' | 'setCountMode'>;
type ActionsSlice = Omit<AppStore, keyof SessionSlice | keyof CatalogSlice | keyof WorkSlice | 'toast' | 'banner' | 'actionSheet'>;
const SessionCtx = createContext<SessionSlice | null>(null);
const CatalogCtx = createContext<CatalogSlice | null>(null);
const WorkCtx = createContext<WorkSlice | null>(null);
const ActionsCtx = createContext<ActionsSlice | null>(null);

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
  const [skuRacks, setSkuRacksState] = useState<Record<string, Rack[]>>({});
  const [rackOverrides, setRackOverridesState] = useState<
    Record<string, Record<string, Rack[]>>
  >({});
  const [stock, setStock] = useState<StockMap>({});
  const [movements, setMovements] = useState<Movement[]>([]);
  const [sheets, setSheets] = useState<Sheet[]>([]);
  const [issues, setIssues] = useState<SheetIssue[]>([]);
  const [requests, setRequests] = useState<CatalogRequest[]>([]);
  const [rackRequests, setRackRequestsState] = useState<RackRequest[]>([]);
  const [backlog, setBacklogState] = useState<BacklogItem[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [pickers, setPickers] = useState<PickerStatus[]>([]);
  const [banner, setBannerState] = useState<Banner | null>(null);
  const [actionSheet, setActionSheetState] = useState<ActionSheet | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  // `5 — In-app toast` draws the pill with a tappable `View` on its right, so
  // a toast can carry the walk to the screen it is about. The plan, not a
  // screen name: it is produced by `planForPushTarget`, the same resolver
  // `useGo` uses, and executed by `GlobalOverlays`.
  const [toastAction, setToastAction] = useState<ToastAction | null>(null);
  const [audit, setAudit] = useState('No permission changes yet.');
  const [lastUsedRack, setLastUsedRack] = useState('');
  const [countMode, setCountMode] = useState<CountMode>('unit');
  const [lang, setLangState] = useState<Lang>(currentLang());

  const setLang = useCallback(async (next: Lang): Promise<string | null> => {
    const res = await api.setMyLang({lang: next});
    if (!res.ok) return res.error;
    setLangState(next);
    setCurrentLang(next);
    return null;
  }, []);
  const [cloudBusy, setCloudBusy] = useState(false);
  const [cloudSyncedAt, setCloudSyncedAt] = useState<number | null>(null);
  const [cloudError, setCloudError] = useState<string | null>(null);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [accountDisabled, setAccountDisabled] = useState(false);
  const [todayCount, setTodayCount] = useState(0);
  const [hasMoreHistory, setHasMoreHistory] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [minVersion, setMinVersion] = useState('2.0.0');
  const [configNotice, setConfigNotice] = useState('');
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const liveSummaryRef = useRef('Live. No snapshot yet.');
  const refreshGen = useRef(0);
  const refreshInflight = useRef<Promise<string | null> | null>(null);
  const sheetsGen = useRef(0);
  const sheetsInflight = useRef<Promise<string | null> | null>(null);
  const pendingPushToken = useRef<string | null>(null);
  const [pendingRoute, setPendingRoute] = useState<PushData | null>(null);
  const pushTokenRef = useRef<string | null>(null);
  const manualSignOut = useRef(false);

  const snap = useRef<Snapshot>(null as unknown as Snapshot);
  snap.current = {
    meId,
    godownId,
    users,
    racks,
    skus,
    skuRacks,
    rackOverrides,
    rackRequests,
    backlog,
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
    setLangState(data.lang);
    setCurrentLang(data.lang);
    setGodownId(data.godownId);
    setGodownNameState(data.godownName);
    setMinVersion(data.minVersion);
    setConfigNotice(data.configNotice);
    setUsers(data.users);
    setRacks(data.racks);
    setSkus(data.skus);
    setSkuRacksState(data.skuRacks);
    setRackOverridesState(data.rackOverrides);
    setStock(data.stock);
    setMovements(data.movements);
    setSheets(data.sheets);
    setIssues(data.issues);
    setRequests(data.requests);
    setRackRequestsState(data.rackRequests);
    setBacklogState(data.backlog);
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
      skuRacks: data.skuRacks,
      rackOverrides: data.rackOverrides,
      stock: data.stock,
      movements: data.movements,
      sheets: data.sheets,
      issues: data.issues,
      requests: data.requests,
      rackRequests: data.rackRequests,
      backlog: data.backlog,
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

  const sayToast = useCallback((t: string, action?: ToastAction | null) => {
    setToast(t);
    setToastAction(action ?? null);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => {
      setToast(null);
      setToastAction(null);
    }, 4000);
  }, []);

  const announceNewNotifications = useCallback(
    (next: AppNotification[]) => {
      const prevIds = new Set(snap.current.notifications.map(n => n.id));
      const fresh = next.filter(n => !n.readAt && !prevIds.has(n.id));
      const firstSync = !hasSyncedOnce.current;
      hasSyncedOnce.current = true;
      if (firstSync || fresh.length === 0) return;
      tapLight();
      if (fresh.length === 1) {
        // The one-notification case is the one with a destination: the same
        // `routeForPush` table the push tap and the startup gate walk, so
        // `View` cannot disagree with the notification centre about where a
        // "Problem on IN-0042" lives.
        const now = snap.current;
        const me = now.users.find(u => u.id === now.meId) ?? null;
        const plan = planForPushTarget(
          {
            // The same three lookups the store's public surface exposes, read
            // off the snapshot so this callback stays independent of them.
            isPickerOnly: () => selIsPickerOnly(me),
            sheetById: (id: string) => now.sheets.find(s => s.id === id),
            skuByBar: (barcode: string) => now.skus.find(s => s.barcode === barcode),
            meId: now.meId,
            requests: now.requests,
            skus: now.skus,
            rackRequests: now.rackRequests,
          },
          {
            kind: fresh[0].kind,
            sheetId: fresh[0].sheetId ?? undefined,
            lineId: fresh[0].lineId ?? undefined,
            issueId: fresh[0].issueId ?? undefined,
            requestId: fresh[0].requestId ?? undefined,
            rackRequestId: (fresh[0].params?.rackRequestId as string | undefined) ?? undefined,
          },
        );
        const copy = renderNotification(
          fresh[0].kind,
          fresh[0].params,
          currentLang(),
        );
        sayToast(
          copy.body ? `${copy.title} · ${copy.body}` : copy.title,
          plan ? {label: tr(currentLang(), 'view'), plan} : null,
        );
      } else {
        sayToast(tr(currentLang(), 'unreadFmt', {n: fresh.length}));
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
        setHasMoreHistory(true);
        setCloudSyncedAt(Date.now());
        setCloudError(null);
        const gid = loaded.data.godownId;
        void loadTodayCounts(gid).then(res => {
          if (!('error' in res)) setTodayCount(res.total);
        });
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

  const pollSinceRef = useRef<string | null>(null);
  const lastFullRef = useRef<number>(0);
  const applyPollDelta = useCallback((delta: {
    sheets: Sheet[]; lines: SheetLine[]; issues: SheetIssue[]; requests: CatalogRequest[];
    rackRequests: RackRequest[]; backlog: BacklogItem[];
    notifications: AppNotification[]; pickers: PickerStatus[];
    stockPatch: {rackCode: string; skuCode: string; onHand: number; reserved: number}[] | null;
  }) => {
    const s = snap.current;
    // Mapped rows only: raw poll rows never enter state (a sheet without its
    // `lines` array crashes every derived selector on the next render).
    if (delta.sheets.length > 0 || delta.lines.length > 0) {
      const upsertLines = (cur: SheetLine[], add: SheetLine[]) => {
        if (add.length === 0) return cur;
        const byId = new Map(cur.map(x => [x.id, x]));
        add.forEach(l => byId.set(l.id, l));
        return [...byId.values()];
      };
      const lineBySheet = new Map<string, SheetLine[]>();
      delta.lines.forEach(l => {
        const a = lineBySheet.get(l.sheetId);
        if (a) a.push(l);
        else lineBySheet.set(l.sheetId, [l]);
      });
      const byId = new Map(s.sheets.map(x => [x.id, x]));
      lineBySheet.forEach((ls, sid) => {
        const cur = byId.get(sid);
        if (cur) byId.set(sid, {...cur, lines: upsertLines(cur.lines, ls)});
      });
      delta.sheets.forEach(sh => {
        const cur = byId.get(sh.id);
        const extra = lineBySheet.get(sh.id) || [];
        if (!cur) byId.set(sh.id, {...sh, lines: extra});
        else byId.set(sh.id, {...sh, lines: upsertLines(cur.lines, extra)});
      });
      const next = [...byId.values()];
      setSheets(next);
      snap.current = {...snap.current, sheets: next};
    }
    if (delta.issues.length > 0) {
      const byId = new Map(s.issues.map(x => [x.id, x]));
      delta.issues.forEach(r => byId.set(r.id, r));
      const next = [...byId.values()];
      setIssues(next);
      snap.current = {...snap.current, issues: next};
    }
    if (delta.requests.length > 0) {
      const byId = new Map(s.requests.map(x => [x.id, x]));
      delta.requests.forEach(r => byId.set(r.id, r));
      const next = [...byId.values()];
      setRequests(next);
      snap.current = {...snap.current, requests: next};
    }
    if (delta.rackRequests.length > 0) {
      const byId = new Map(s.rackRequests.map(x => [x.id, x]));
      delta.rackRequests.forEach(r => byId.set(r.id, r));
      const next = [...byId.values()];
      setRackRequestsState(next);
      snap.current = {...snap.current, rackRequests: next};
    }
    if (delta.backlog.length > 0) {
      const byId = new Map(s.backlog.map(x => [x.id, x]));
      delta.backlog.forEach(r => byId.set(r.id, r));
      const next = [...byId.values()];
      setBacklogState(next);
      snap.current = {...snap.current, backlog: next};
    }
    if (delta.notifications.length > 0) {
      announceNewNotifications(delta.notifications);
      const byId = new Map(s.notifications.map(x => [x.id, x]));
      delta.notifications.forEach(r => byId.set(r.id, r));
      const next = [...byId.values()];
      setNotifications(next);
      snap.current = {...snap.current, notifications: next};
    }
    if (delta.pickers.length > 0) {
      setPickers(delta.pickers);
      snap.current = {...snap.current, pickers: delta.pickers};
    }
    if (delta.stockPatch && delta.stockPatch.length > 0) {
      const next: StockMap = {...s.stock};
      delta.stockPatch.forEach(p => {
        const row = {...(next[p.rackCode] || {})};
        row[p.skuCode] = {onHand: p.onHand, reserved: p.reserved, available: p.onHand - p.reserved, incoming: row[p.skuCode]?.incoming || 0};
        next[p.rackCode] = row;
      });
      setStock(next);
      snap.current = {...snap.current, stock: next};
    }
  }, [announceNewNotifications]);

  const refreshSheetsFull = useCallback(async () => {
    const s = snap.current;
    if (!s.meId || !s.godownId) return 'Not signed in.';
    if (sheetsInflight.current) return sheetsInflight.current;
    const gen = ++sheetsGen.current;
    const run = (async () => {
      setCloudBusy(true);
      setCloudError(null);
      try {
        const loaded = await loadSheets({
          godownId: s.godownId as string,
          meId: s.meId as string,
          users: s.users,
          racks: s.racks,
          skus: s.skus,
        });
        if (gen !== sheetsGen.current) return null;
        if ('error' in loaded) {
          setCloudError(loaded.error);
          return loaded.error;
        }
        announceNewNotifications(loaded.notifications);
        setSheets(loaded.sheets);
        setIssues(loaded.issues);
        setRequests(loaded.requests);
        setRackRequestsState(loaded.rackRequests);
        setBacklogState(loaded.backlog);
        setNotifications(loaded.notifications);
        setPickers(loaded.pickers);
        setStock(loaded.stock);
        setSkuRacksState(loaded.skuRacks);
        setRackOverridesState(loaded.rackOverrides);
        snap.current = {
          ...snap.current,
          sheets: loaded.sheets,
          issues: loaded.issues,
          requests: loaded.requests,
          rackRequests: loaded.rackRequests,
          backlog: loaded.backlog,
          notifications: loaded.notifications,
          pickers: loaded.pickers,
          stock: loaded.stock,
          skuRacks: loaded.skuRacks,
          rackOverrides: loaded.rackOverrides,
        };
        setCloudSyncedAt(Date.now());
        pollSinceRef.current = new Date().toISOString();
        lastFullRef.current = Date.now();
        setCloudError(null);
        return null;
      } catch {
        if (gen !== sheetsGen.current) return null;
        const msg = 'Could not reach the godown.';
        setCloudError(msg);
        return msg;
      } finally {
        if (gen === sheetsGen.current) {
          setCloudBusy(false);
          sheetsInflight.current = null;
        }
      }
    })();
    sheetsInflight.current = run;
    return run;
  }, [announceNewNotifications]);

  const refreshSheets = useCallback(async (opts?: {full?: boolean}): Promise<string | null> => {
    if (opts?.full) return refreshSheetsFull();
    const s = snap.current;
    if (!s.meId || !s.godownId) return 'Not signed in.';
    if (Date.now() - lastFullRef.current > 10 * 60 * 1000 || !pollSinceRef.current) {
      return refreshSheetsFull();
    }
    const since = pollSinceRef.current;
    const res = await api.pollChanges({since});
    if (!res.ok) return res.error;
    const d = mapPollDelta(res.data as unknown as Record<string, unknown>, s.users, s.skus);
    const rackById = new Map(s.racks.map(r => [r.id, r.code]));
    const skuById = new Map(s.skus.map(x => [x.id, x.code]));
    const stockPatch = d.stock.map(row => ({
      rackCode: rackById.get(row.rack_id) || '',
      skuCode: skuById.get(row.sku_id) || '',
      onHand: row.qty_on_hand,
      reserved: row.qty_reserved,
    })).filter(p => p.rackCode && p.skuCode);
    applyPollDelta({sheets: d.sheets, lines: d.lines, issues: d.issues, requests: d.requests, rackRequests: d.rackRequests, backlog: d.backlog, notifications: d.notifications, pickers: d.pickers, stockPatch});
    pollSinceRef.current = d.serverTime;
    setCloudSyncedAt(Date.now());
    return null;
  }, [applyPollDelta, refreshSheetsFull]);

  const refreshTodayCount = useCallback(async (): Promise<void> => {
    const gid = snap.current.godownId;
    if (!gid) return;
    const res = await loadTodayCounts(gid);
    if (!('error' in res)) setTodayCount(res.total);
  }, []);

  const loadMoreMovements = useCallback(async (): Promise<string | null> => {
    const s = snap.current;
    if (!s.godownId || loadingMore) return null;
    if (!s.movements.length) return null;
    const oldest = [...s.movements].sort((a, b) =>
      a.createdAt < b.createdAt ? -1 : 1,
    )[0]?.createdAt;
    if (!oldest) return null;
    setLoadingMore(true);
    try {
      const res = await loadMovementsBefore({
        godownId: s.godownId,
        beforeIso: oldest,
        limit: 100,
        sheets: s.sheets,
      });
      if ('error' in res) return res.error;
      if (res.movements.length === 0 || !res.nextBefore) {
        setHasMoreHistory(false);
      }
      if (res.movements.length > 0) {
        const seen = new Set(s.movements.map(m => m.id));
        const fresh = res.movements.filter(m => !seen.has(m.id));
        const next = [...s.movements, ...fresh].sort((a, b) =>
          a.createdAt > b.createdAt ? -1 : 1,
        );
        setMovements(next);
        snap.current = {...snap.current, movements: next};
      }
      return null;
    } finally {
      setLoadingMore(false);
    }
  }, [loadingMore]);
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

  const resetLocal = useCallback((expired = false) => {
    setMeId(null);
    setGodownId(null);
    setGodownNameState('');
    setUsers([]);
    setRacks([]);
    setSkus([]);
    setSkuRacksState({});
    setRackOverridesState({});
    setStock({});
    setMovements([]);
    setSheets([]);
    setIssues([]);
    setRequests([]);
    setRackRequestsState([]);
    setBacklogState([]);
    setNotifications([]);
    setPickers([]);
    setBannerState(null);
    setActionSheetState(null);
    setAudit('No permission changes yet.');
    setPendingRoute(null);
    pushTokenRef.current = null;
    setLastUsedRack('');
    setCloudBusy(false);
    setCloudSyncedAt(null);
    setCloudError(null);
    setSessionExpired(expired);
    setTodayCount(0);
    setHasMoreHistory(true);
    setLoadingMore(false);
    setMinVersion('2.0.0');
    setConfigNotice('');
    // accountDisabled survives resetLocal so Login can explain the sign-out.
    hasSyncedOnce.current = false;
    liveSummaryRef.current = 'Live. No snapshot yet.';
  }, []);

  useEffect(() => {
    let live = true;
    (async () => {
      const prefs = await loadPrefs();
      if (!live) return;
      setLastUsedRack(prefs.lastUsedRack);
      setCountMode(prefs.countMode);
      setLangState(prefs.lang);
      // Keeps the pre-store screens (Sign in, Update needed, Something broke)
      // in step with a language change made from inside the app.
      setCurrentLang(prefs.lang);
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
    savePrefs({lastUsedRack, countMode, lang});
  }, [ready, lastUsedRack, countMode, lang]);

  useEffect(() => {
    api.setAccountDisabledHandler(() => setAccountDisabled(true));
    return () => api.setAccountDisabledHandler(null);
  }, []);

  useEffect(() => {
    const sub = supabase.auth.onAuthStateChange(event => {
      if (event === 'SIGNED_OUT') {
        const wasManual = manualSignOut.current;
        manualSignOut.current = false;
        resetLocal(wasManual ? false : true);
      } else if (event === 'SIGNED_IN') {
        void refreshCloud();
      }
    });
    return () => sub.data.subscription.unsubscribe();
  }, [refreshCloud, resetLocal]);

  const say = useCallback((t: string) => {
    setToast(t);
    setToastAction(null);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    // `5 — In-app toast` hangs the pill for 4 s before it dismisses itself.
    toastTimer.current = setTimeout(() => {
      setToast(null);
      setToastAction(null);
    }, 4000);
  }, []);
  const setBanner = useCallback((b: Banner | null) => setBannerState(b), []);
  const setActionSheet = useCallback(
    (s: ActionSheet | null) => setActionSheetState(s),
    [],
  );

  const actx: ActionCtx = useMemo(
    () => ({
      snap,
      setters: {
        setSheets,
        setIssues,
        setRequests,
        setRackRequests: setRackRequestsState,
        setBacklog: setBacklogState,
        setNotifications,
        setRacks,
        setSkus,
        setSkuRacks: setSkuRacksState,
        setRackOverrides: setRackOverridesState,
        setUsers,
        setAudit,
        setStock,
        setMovements,
      },
      refreshSheets,
      say,
    }),
    [refreshSheets, say],
  );
  const sheetActions = useMemo(() => makeSheetActions(actx), [actx]);
  const catalogActions = useMemo(() => makeCatalogActions(actx), [actx]);
  const miscActions = useMemo(() => makeMiscActions(actx), [actx]);
  const adminActions = useMemo(() => makeAdminActions(actx), [actx]);
  const authActions = useMemo(() => makeAuthActions({
    snap, applySnapshot: (d: GodownSnapshot) => applyRef.current(d), setCloudSyncedAt, setCloudError,
    setSessionExpired, setAccountDisabled, setGodownNameState,
    maybeRegisterPushToken, startPush, resetLocal, pushTokenRef, manualSignOut,
  }), [maybeRegisterPushToken, resetLocal, startPush]);

  const dataValue = useMemo<
    Omit<AppStore, 'toast' | 'banner' | 'actionSheet'>
  >(() => {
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
    const now = () => stamp().time;

    return {
      ready,
      godownName,
      godownId,
      meId,
      users,
      racks,
      skus,
      skuRacks,
      rackOverrides,
      stock,
      movements,
      sheets,
      issues,
      requests,
      rackRequests,
      backlog,
      notifications,
      pickers,
      incomingUnits: incomingUnits(stock),
      reservedUnits: reservedUnits(stock),
      unreadCount: notifications.filter(n => !n.readAt).length,
      atDeskUnits: selHeldItems(backlog).reduce((n, b) => n + b.remaining, 0),
      audit,
      pendingRoute,
      setPendingRoute,
      lastUsedRack,
      setLastUsedRack,
      countMode,
      setCountMode,
      lang,
      setLang,
      me,
      can,
      cloudBusy,
      cloudSyncedAt,
      cloudError,
      sessionExpired,
      accountDisabled,
      minVersion,
      configNotice,
      todayCount,
      hasMoreHistory,
      loadingMore,
      refreshCloud,
      refreshSheets,
      refreshTodayCount,
      loadMoreMovements,
      liveSummary: () => liveSummaryRef.current,
      ...authActions,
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
      pendingRackRequests: () => rackRequests.filter(r => r.status === 'pending'),
      awaitingDesk: () => selAwaitingDesk(backlog),
      heldItems: () => selHeldItems(backlog),
      remainingOf: item => selRemainingOf(item),
      isPickerOnly: () => selIsPickerOnly(me),
      availableOn: (rackCode, skuCode) => availableOn(stock, rackCode, skuCode),
      racksHolding: skuCode => selRacksHolding(racks, stock, skuCode),
      rackFillColor: level => selRackFillColor(level),
      racksFor: skuId => selRacksFor(skuRacks, skuId),
      isLinked: (skuId, rackId) => selIsLinked(skuRacks, skuId, rackId),
      overridesFor: sheetId => selOverridesFor(rackOverrides, sheetId),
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
      skuRacks,
      rackOverrides,
      stock,
      movements,
      sheets,
      issues,
      requests,
      rackRequests,
      backlog,
      notifications,
      pickers,
      audit,
      pendingRoute,
      lastUsedRack,
      countMode,
      lang,
      setLang,
      cloudBusy,
      cloudSyncedAt,
      cloudError,
      sessionExpired,
      accountDisabled,
      minVersion,
      configNotice,
      todayCount,
      hasMoreHistory,
      loadingMore,
      refreshCloud,
      refreshSheets,
      refreshTodayCount,
      loadMoreMovements,
      startPush,
      say,
      setBanner,
      setActionSheet,
      adminActions,
      catalogActions,
      miscActions,
      sheetActions,
      authActions,
      resetLocal,
    ],
  );

  const sessionValue = useMemo<SessionSlice>(() => ({
    meId: dataValue.meId, me: dataValue.me, can: dataValue.can, lang: dataValue.lang,
    setLang: dataValue.setLang, ready: dataValue.ready, godownName: dataValue.godownName,
    godownId: dataValue.godownId, sessionExpired: dataValue.sessionExpired,
    accountDisabled: dataValue.accountDisabled, login: dataValue.login, logout: dataValue.logout,
    setGodownName: dataValue.setGodownName, pendingRoute: dataValue.pendingRoute,
    setPendingRoute: dataValue.setPendingRoute, minVersion: dataValue.minVersion,
    configNotice: dataValue.configNotice,
  }), [dataValue]);
  const catalogValue = useMemo<CatalogSlice>(() => ({
    racks: dataValue.racks, skus: dataValue.skus, skuRacks: dataValue.skuRacks,
    rackOverrides: dataValue.rackOverrides, stock: dataValue.stock, movements: dataValue.movements,
    qty: dataValue.qty, rackUnits: dataValue.rackUnits, rackSkus: dataValue.rackSkus,
    totalOf: dataValue.totalOf, racksWith: dataValue.racksWith, skuByCode: dataValue.skuByCode,
    skuByBar: dataValue.skuByBar, racksFor: dataValue.racksFor, isLinked: dataValue.isLinked,
    overridesFor: dataValue.overridesFor, availableOn: dataValue.availableOn,
    racksHolding: dataValue.racksHolding, rackFillColor: dataValue.rackFillColor,
    incomingUnits: dataValue.incomingUnits, reservedUnits: dataValue.reservedUnits,
    todayCount: dataValue.todayCount, refreshTodayCount: dataValue.refreshTodayCount,
    hasMoreHistory: dataValue.hasMoreHistory, loadingMore: dataValue.loadingMore,
    loadMoreMovements: dataValue.loadMoreMovements,
  }), [dataValue]);
  const workValue = useMemo<WorkSlice>(() => ({
    sheets: dataValue.sheets, issues: dataValue.issues, requests: dataValue.requests,
    rackRequests: dataValue.rackRequests, backlog: dataValue.backlog, pickers: dataValue.pickers,
    notifications: dataValue.notifications, unreadCount: dataValue.unreadCount,
    atDeskUnits: dataValue.atDeskUnits, audit: dataValue.audit, users: dataValue.users,
    sheetById: dataValue.sheetById, linesFor: dataValue.linesFor, derived: dataValue.derived,
    activeSheets: dataValue.activeSheets, recentSheets: dataValue.recentSheets,
    myDrafts: dataValue.myDrafts, myActiveSheet: dataValue.myActiveSheet,
    freePickers: dataValue.freePickers, openIssues: dataValue.openIssues,
    pendingRequests: dataValue.pendingRequests, pendingRackRequests: dataValue.pendingRackRequests,
    awaitingDesk: dataValue.awaitingDesk, heldItems: dataValue.heldItems,
    remainingOf: dataValue.remainingOf, isPickerOnly: dataValue.isPickerOnly,
    refreshCloud: dataValue.refreshCloud, refreshSheets: dataValue.refreshSheets,
    liveSummary: dataValue.liveSummary, cloudBusy: dataValue.cloudBusy,
    cloudSyncedAt: dataValue.cloudSyncedAt, cloudError: dataValue.cloudError,
    fetchSheetEvents: dataValue.fetchSheetEvents, lastUsedRack: dataValue.lastUsedRack,
    setLastUsedRack: dataValue.setLastUsedRack, countMode: dataValue.countMode,
    setCountMode: dataValue.setCountMode,
  }), [dataValue]);
  const actionsValue = useMemo<ActionsSlice>(() => {
    const {meId, me, can, lang, setLang, ready, godownName, godownId, sessionExpired,
      accountDisabled, login, logout, setGodownName, pendingRoute, setPendingRoute,
      minVersion, configNotice, racks, skus, skuRacks, rackOverrides, stock, movements,
      qty, rackUnits, rackSkus, totalOf, racksWith, skuByCode, skuByBar, racksFor, isLinked,
      overridesFor, availableOn, racksHolding, rackFillColor, incomingUnits, reservedUnits,
      todayCount, refreshTodayCount, hasMoreHistory, loadingMore, loadMoreMovements,
      sheets, issues, requests, rackRequests, backlog, pickers, notifications, unreadCount,
      atDeskUnits, audit, users, sheetById, linesFor, derived, activeSheets, recentSheets,
      myDrafts, myActiveSheet, freePickers, openIssues, pendingRequests, pendingRackRequests,
      awaitingDesk, heldItems, remainingOf, isPickerOnly, refreshCloud, refreshSheets,
      liveSummary, cloudBusy, cloudSyncedAt, cloudError, fetchSheetEvents, lastUsedRack,
      setLastUsedRack, countMode, setCountMode, ...rest} = dataValue;
    return rest;
  }, [dataValue]);

  const uiValue = useMemo(
    () => ({
      toast,
      toastAction,
      banner,
      actionSheet,
      say,
      setBanner,
      setActionSheet,
    }),
    [toast, toastAction, banner, actionSheet, say, setBanner, setActionSheet],
  );

  return (
    <UiCtx.Provider value={uiValue}>
      <DataCtx.Provider value={dataValue}>
        <SessionCtx.Provider value={sessionValue}>
          <CatalogCtx.Provider value={catalogValue}>
            <WorkCtx.Provider value={workValue}>
              <ActionsCtx.Provider value={actionsValue}>{children}</ActionsCtx.Provider>
            </WorkCtx.Provider>
          </CatalogCtx.Provider>
        </SessionCtx.Provider>
      </DataCtx.Provider>
    </UiCtx.Provider>
  );
};

export const useAppData = () => {
  const ctx = useContext(DataCtx);
  if (!ctx) throw new Error('useAppData outside provider');
  return ctx;
};

export const useSession = () => {
  const ctx = useContext(SessionCtx);
  if (!ctx) throw new Error('useSession outside provider');
  return ctx;
};

export const useCatalog = () => {
  const ctx = useContext(CatalogCtx);
  if (!ctx) throw new Error('useCatalog outside provider');
  return ctx;
};

export const useWork = () => {
  const ctx = useContext(WorkCtx);
  if (!ctx) throw new Error('useWork outside provider');
  return ctx;
};

export const useActions = () => {
  const ctx = useContext(ActionsCtx);
  if (!ctx) throw new Error('useActions outside provider');
  return ctx;
};

export const useAppUi = () => {
  const ctx = useContext(UiCtx);
  if (!ctx) throw new Error('useAppUi outside provider');
  return ctx;
};

// Use `useSession`/`useCatalog`/`useWork`/`useActions` for data and `useAppUi()`
// only where toast, banner or actionSheet are read or set.

export const moveTypeLabel = (type: Movement['type']) =>
  type === 'out'
    ? tr(currentLang(), 'moveOut')
    : type === 'adjust'
      ? tr(currentLang(), 'moveAdj')
      : type === 'backlog_in'
        ? tr(currentLang(), 'moveBacklogIn')
        : type === 'backlog_out'
          ? tr(currentLang(), 'moveBacklogOut')
          : tr(currentLang(), 'moveIn');

export const moveQtyLabel = (m: Movement) => {
  if (m.type === 'adjust') {
    const sign = m.after >= m.before ? '+' : '−';
    return `${sign}${m.qty}`;
  }
  if (m.type === 'backlog_in') {
    return `→ DESK +${m.qty}`;
  }
  if (m.type === 'backlog_out') {
    return `DESK → −${m.qty}`;
  }
  return `${m.type === 'out' ? '−' : '+'}${m.qty}`;
};
