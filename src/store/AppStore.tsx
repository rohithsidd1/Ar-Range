import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {AppState} from 'react-native';

import {
  friendlyError,
  loadGodown,
  loadInventory,
  loadPeople,
  mapRack,
  mapSku,
  snapshotSummary,
  toDbTemplate,
  type GodownSnapshot,
  type StockMap,
} from '../lib/cloud';
import {supabase} from '../lib/supabase';
import {vibrateError, vibrateLight, vibrateSuccess} from '../utils/haptics';
import {
  clearLegacyInventory,
  loadPrefs,
  savePrefs,
  clockLabel,
  stamp,
  todayLabel,
} from './persist';
import type {
  Banner,
  Movement,
  Permission,
  Rack,
  RoleTemplate,
  ScanDraft,
  Session,
  SessionType,
  Sheet,
  Sku,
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
];

const ALL = Object.fromEntries(PERMS.map(([k]) => [k, true])) as User['perms'];
const SUP = {
  stock_in: true,
  stock_out: true,
  find_stock: true,
  view_history: true,
  create_sku: true,
  edit_sku: true,
  create_rack: true,
  edit_rack: true,
  undo_own: true,
} as User['perms'];
const FLOOR = {
  stock_in: true,
  stock_out: true,
  find_stock: true,
  view_history: true,
  undo_own: true,
} as User['perms'];

export const TEMPLATES: Record<RoleTemplate, Partial<User['perms']>> = {
  Admin: ALL,
  Supervisor: SUP,
  Floor: FLOOR,
  Custom: {},
};

interface Snapshot {
  meId: string | null;
  godownId: string | null;
  users: User[];
  racks: Rack[];
  skus: Sku[];
  stock: StockMap;
  movements: Movement[];
  session: Session | null;
  mode: 'unit' | 'box';
  lastUsedRack: string;
}

export type PendingCreate = {barcode: string; rack: string};

export interface AppStore {
  ready: boolean;
  godownName: string;
  meId: string | null;
  users: User[];
  racks: Rack[];
  skus: Sku[];
  stock: StockMap;
  movements: Movement[];
  session: Session | null;
  mode: 'unit' | 'box';
  torch: boolean;
  banner: Banner | null;
  sheet: Sheet | null;
  toast: string | null;
  audit: string;
  lastUsedRack: string;
  pendingCreate: PendingCreate | null;
  me: User | null;
  can: (p: Permission) => boolean;
  cloudBusy: boolean;
  cloudSyncedAt: number | null;
  cloudError: string | null;
  refreshCloud: () => Promise<string | null>;
  liveSummary: () => string;
  login: (email: string, password: string) => Promise<string | null>;
  logout: () => Promise<void>;
  setGodownName: (name: string) => Promise<string | null>;
  qty: (rack: string, code: string) => number;
  rackUnits: (code: string) => number;
  rackSkus: (code: string) => number;
  totalOf: (code: string) => number;
  racksWith: (code: string) => Rack[];
  skuByCode: (code: string) => Sku | undefined;
  skuByBar: (barcode: string) => Sku | undefined;
  prepareSession: (type: SessionType) => void;
  startSession: (type: SessionType, rack: string | null) => Promise<string | null>;
  scan: (barcode: string) => void;
  updateDraft: (patch: Partial<ScanDraft>) => void;
  discardDraft: () => void;
  confirmDraft: () => Promise<string | null>;
  setMode: (mode: 'unit' | 'box') => void;
  toggleTorch: () => void;
  undoLast: () => Promise<void>;
  clearSession: () => void;
  setBanner: (b: Banner | null) => void;
  setSheet: (s: Sheet | null) => void;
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
  clearPendingCreate: () => void;
  applyTemplate: (userId: string, template: RoleTemplate) => Promise<string | null>;
  togglePerm: (userId: string, key: Permission) => Promise<string | null>;
  now: () => string;
}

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
  const [session, setSession] = useState<Session | null>(null);
  const [mode, setMode] = useState<'unit' | 'box'>('unit');
  const [torch, setTorch] = useState(false);
  const [banner, setBanner] = useState<Banner | null>(null);
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [audit, setAudit] = useState('No permission changes yet.');
  const [lastUsedRack, setLastUsedRack] = useState('');
  const [pendingCreate, setPendingCreate] = useState<PendingCreate | null>(null);
  const [cloudBusy, setCloudBusy] = useState(false);
  const [cloudSyncedAt, setCloudSyncedAt] = useState<number | null>(null);
  const [cloudError, setCloudError] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const writing = useRef(false);
  const liveSummaryRef = useRef('Live. No snapshot yet.');
  const refreshGen = useRef(0);
  const refreshInflight = useRef<Promise<string | null> | null>(null);

  const snap = useRef<Snapshot>(null as unknown as Snapshot);
  snap.current = {
    meId,
    godownId,
    users,
    racks,
    skus,
    stock,
    movements,
    session,
    mode,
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
    };
  };
  const applyRef = useRef(applySnapshot);
  applyRef.current = applySnapshot;

  const endCloudSession = (id: string | null | undefined) => {
    if (!id) return;
    void supabase
      .from('scan_sessions')
      .update({ended_at: new Date().toISOString()})
      .eq('id', id);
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

  const resetLocal = () => {
    setMeId(null);
    setGodownId(null);
    setGodownNameState('');
    setUsers([]);
    setRacks([]);
    setSkus([]);
    setStock({});
    setMovements([]);
    setSession(null);
    setBanner(null);
    setSheet(null);
    setPendingCreate(null);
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
      const {data} = await supabase.auth.getSession();
      if (data.session) {
        const loaded = await loadGodown();
        if (!live) return;
        if (loaded.ok) {
          applySnapshot(loaded.data);
          setCloudSyncedAt(Date.now());
        } else if (loaded.signOut) await supabase.auth.signOut();
      }
      if (live) setReady(true);
    })();
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    const sub = AppState.addEventListener('change', next => {
      if (next === 'active') void refreshCloud();
    });
    return () => sub.remove();
  }, [refreshCloud]);

  useEffect(() => {
    if (!ready) return;
    savePrefs({lastUsedRack});
  }, [ready, lastUsedRack]);

  const me = users.find(u => u.id === meId) ?? null;
  const can = (p: Permission) => !!(me && me.perms[p]);
  const now = () => stamp().time;
  const qty = (rack: string, code: string) => stock[rack]?.[code] || 0;
  const rackUnits = (code: string) =>
    Object.values(stock[code] || {}).reduce((a, b) => a + b, 0);
  const rackSkus = (code: string) =>
    Object.values(stock[code] || {}).filter(v => v > 0).length;
  const totalOf = (code: string) =>
    racks.reduce((n, r) => n + qty(r.code, code), 0);
  const racksWith = (code: string) => racks.filter(r => qty(r.code, code) > 0);
  const skuByCode = (code: string) => skus.find(s => s.code === code);
  const skuByBar = (barcode: string) => skus.find(s => s.barcode === barcode);

  const say = (t: string) => {
    setToast(t);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2600);
  };

  const refuse = (title: string, text: string) => {
    setBanner({title, text});
    vibrateError();
    say(`${title}. ${text}`);
  };

  const refreshInventory = async () => {
    const s = snap.current;
    if (!s.godownId) return;
    const inv = await loadInventory(s.godownId, s.racks, s.skus);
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

  const makeDraft = (sku: Sku, rack: string | null): ScanDraft => {
    const s = snap.current;
    const onHand = rack ? s.stock[rack]?.[sku.code] || 0 : 0;
    const box = s.mode === 'box';
    return {
      barcode: sku.barcode,
      skuCode: sku.code,
      name: sku.name,
      qty: 1,
      pack: box && sku.pack <= 1 ? 0 : sku.pack,
      onHand,
      rack,
    };
  };

  const placeDraft = (sku: Sku, rack: string | null) => {
    setBanner(null);
    setSession(prev =>
      prev
        ? {...prev, rack: rack ?? prev.rack, draft: makeDraft(sku, rack ?? prev.rack)}
        : prev,
    );
    if (rack) setLastUsedRack(rack);
    vibrateLight();
    say(
      snap.current.mode === 'box'
        ? `Scanned ${sku.name}. How many boxes, and how many units in each box?`
        : `Scanned ${sku.name}. How many units? Then confirm.`,
    );
  };

  const finishWrite = (
    type: 'in' | 'out' | 'adjust',
    rack: string,
    sku: Sku,
    q: number,
    box: boolean,
    boxCount: number | undefined,
    after: number,
  ) => {
    const sign = type === 'out' ? '−' : type === 'adjust' ? '' : '+';
    const boxBit =
      box && boxCount
        ? `${boxCount} ${boxCount === 1 ? 'box' : 'boxes'}`
        : '';
    setBanner(null);
    setLastUsedRack(rack);
    setSession(prev =>
      prev
        ? {
            ...prev,
            rack,
            draft: type === 'adjust' ? prev.draft : null,
            lines:
              type === 'adjust'
                ? prev.lines.slice(0, -1)
                : [
                    ...prev.lines,
                    {
                      name: sku.name,
                      code: sku.code,
                      qty: q,
                      skuId: sku.id,
                      rackId:
                        snap.current.racks.find(r => r.code === rack)?.id || '',
                      rackCode: rack,
                      type: prev.type,
                    },
                  ],
            last:
              type === 'adjust'
                ? {
                    name: sku.name,
                    barcode: sku.barcode,
                    delta: 'reversed',
                    onRack: `${after} on ${rack}`,
                  }
                : {
                    name: sku.name,
                    barcode: sku.barcode,
                    delta: boxBit ? `${sign}${q} · ${boxBit}` : `${sign}${q}`,
                    onRack: `${after} on ${rack}`,
                  },
          }
        : prev,
    );
    vibrateSuccess();
    if (type === 'adjust') {
      say('Reversing movement written. The original row stays in history.');
      return;
    }
    say(
      type === 'out'
        ? boxBit
          ? `Took ${boxBit} (${q} units) of ${sku.name} from ${rack}. Now ${after} on this rack.`
          : `Took ${q} units of ${sku.name} from ${rack}. Now ${after} on this rack.`
        : boxBit
          ? `Added ${boxBit} (${q} units) of ${sku.name} to ${rack}. Now ${after} on this rack.`
          : `Added ${q} units of ${sku.name} to ${rack}. Now ${after} on this rack.`,
    );
  };

  const value = useMemo<AppStore>(
    () => ({
      ready,
      godownName,
      meId,
      users,
      racks,
      skus,
      stock,
      movements,
      session,
      mode,
      torch,
      banner,
      sheet,
      toast,
      audit,
      lastUsedRack,
      pendingCreate,
      me,
      can,
      cloudBusy,
      cloudSyncedAt,
      cloudError,
      refreshCloud,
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
        void supabase
          .from('profiles')
          .update({last_seen_at: new Date().toISOString()})
          .eq('id', loaded.data.meId);
        return null;
      },
      logout: async () => {
        endCloudSession(snap.current.session?.cloudId);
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
      prepareSession: type => {
        endCloudSession(snap.current.session?.cloudId);
        setSession({
          type,
          rack: null,
          cloudId: null,
          lines: [],
          last: null,
          started: now(),
          draft: null,
        });
        setBanner(null);
      },
      startSession: async (type, rack) => {
        const rackRow = rack
          ? snap.current.racks.find(r => r.code === rack)
          : null;
        if (rack && !rackRow) return 'Unknown rack.';
        const {data, error} = await supabase.rpc('start_scan_session', {
          p_type: type,
          p_rack_id: rackRow?.id ?? null,
        });
        if (error) return friendlyError(error, 'Could not start session.');
        const rec = Array.isArray(data) ? data[0] : data;
        if (!rec?.id) return 'Could not start session.';
        endCloudSession(snap.current.session?.cloudId);
        setSession({
          type,
          rack,
          cloudId: rec.id,
          lines: [],
          last: null,
          started: now(),
          draft: null,
        });
        if (rack) setLastUsedRack(rack);
        setBanner(null);
        return null;
      },
      scan: barcode => {
        const s = snap.current;
        if (!s.session) return;
        const existing = s.session.draft;
        if (existing) {
          if (existing.barcode === barcode) {
            vibrateLight();
            say('This scan is waiting. Edit it below, then confirm.');
            return;
          }
          setSheet({
            title: 'Unconfirmed scan',
            body: `${existing.name} is waiting. Confirm it first, or replace it with this new barcode.`,
            actions: [
              {
                label: 'KEEP CURRENT',
                kind: 'plain',
                onPress: () => setSheet(null),
              },
              {
                label: 'REPLACE',
                kind: 'accent',
                onPress: () => {
                  setSheet(null);
                  const found = snap.current.skus.find(x => x.barcode === barcode);
                  if (!found) {
                    setSession(prev => (prev ? {...prev, draft: null} : prev));
                    if (snap.current.session?.type === 'out') {
                      refuse(
                        'Refused · unknown code',
                        `${barcode} was never received. Items are not created on the way out.`,
                      );
                      return;
                    }
                    setPendingCreate({
                      barcode,
                      rack: snap.current.session?.rack || '',
                    });
                    return;
                  }
                  placeDraft(found, snap.current.session?.rack || null);
                },
              },
            ],
          });
          vibrateLight();
          return;
        }
        const sku = s.skus.find(x => x.barcode === barcode);
        const actor = s.users.find(u => u.id === s.meId);
        if (s.session.type === 'in') {
          if (!sku) {
            vibrateError();
            setSheet({
              title: 'Unknown barcode',
              body: `${barcode} is not in the catalog. Create it now. Nothing is added until you confirm.`,
              actions: actor?.perms.create_sku
                ? [
                    {
                      label: 'CREATE ITEM',
                      kind: 'accent',
                      onPress: () => {
                        setSheet(null);
                        setPendingCreate({
                          barcode,
                          rack: s.session?.rack || '',
                        });
                      },
                    },
                    {
                      label: 'IGNORE',
                      kind: 'plain',
                      onPress: () => setSheet(null),
                    },
                  ]
                : [
                    {
                      label: 'IGNORE',
                      kind: 'plain',
                      onPress: () => setSheet(null),
                    },
                  ],
            });
            say('Unknown barcode. Create the item or ignore.');
            return;
          }
          placeDraft(sku, s.session.rack);
          return;
        }
        if (!sku) {
          refuse(
            'Refused · unknown code',
            `${barcode} was never received. Items are not created on the way out.`,
          );
          return;
        }
        if (!s.session.rack) {
          const holders = s.racks.filter(
            r => (s.stock[r.code]?.[sku.code] || 0) > 0,
          );
          if (!holders.length) {
            refuse(
              'Refused · not on any rack',
              `${sku.name} is in the catalog but has zero on hand.`,
            );
            return;
          }
          if (holders.length === 1) {
            placeDraft(sku, holders[0].code);
            return;
          }
          setSheet({
            title: 'Which rack?',
            body: `${sku.name} is on more than one rack. Pick where this dispatch comes from. Nothing is deducted yet.`,
            actions: holders.map(r => ({
              label: `${r.code}  ·  ${s.stock[r.code]?.[sku.code] || 0} on hand`,
              kind: 'plain' as const,
              onPress: () => {
                setSheet(null);
                placeDraft(sku, r.code);
              },
            })),
          });
          vibrateLight();
          say('This item is on more than one rack. Pick one.');
          return;
        }
        const have = s.stock[s.session.rack]?.[sku.code] || 0;
        if (have === 0) {
          const other = s.racks.filter(
            r => (s.stock[r.code]?.[sku.code] || 0) > 0,
          );
          const where = other.length
            ? other
                .map(r => `${r.code} (${s.stock[r.code]?.[sku.code] || 0})`)
                .join(', ')
            : 'nowhere';
          refuse(`Not on ${s.session.rack}`, `${sku.name} is on ${where}.`);
          return;
        }
        placeDraft(sku, s.session.rack);
      },
      updateDraft: patch => {
        setSession(prev =>
          prev?.draft ? {...prev, draft: {...prev.draft, ...patch}} : prev,
        );
      },
      discardDraft: () => {
        setSession(prev => (prev ? {...prev, draft: null} : prev));
        vibrateLight();
        say('Scan discarded. Ready for the next barcode.');
      },
      confirmDraft: async () => {
        const s = snap.current;
        const draft = s.session?.draft;
        if (!s.session || !draft) return 'Nothing to confirm.';
        if (writing.current) return 'Already writing.';
        const count = Math.floor(Number(draft.qty));
        const box = s.mode === 'box';
        if (!count || count < 1) {
          return box ? 'How many boxes?' : 'How many units?';
        }
        const rackCode = draft.rack || s.session.rack;
        if (!rackCode) return 'Pick a rack first.';
        const name = draft.name.trim();
        if (!name) return 'Name is required.';
        const old = s.skus.find(x => x.barcode === draft.barcode);
        if (!old) return 'Item is missing from the catalog.';
        const skuCode = (draft.skuCode.trim() || old.code).toUpperCase();
        if (skuCode !== old.code && s.skus.some(x => x.code === skuCode)) {
          return 'That SKU code already exists.';
        }
        const packIn = Math.floor(Number(draft.pack));
        let units = count;
        let pack = old.pack;
        if (box) {
          if (!packIn || packIn < 1) {
            return 'How many units are in each box?';
          }
          units = count * packIn;
          pack = packIn;
        }
        if (s.session.type === 'out') {
          const have = s.stock[rackCode]?.[old.code] || 0;
          if (have < units) {
            refuse(
              `Only ${have} on ${rackCode}`,
              box
                ? `${count} ${count === 1 ? 'box' : 'boxes'} is ${units} units.`
                : `You asked to take ${units} units.`,
            );
            return `Only ${have} on ${rackCode}.`;
          }
        }
        const rackRow = s.racks.find(r => r.code === rackCode);
        if (!rackRow) return 'Unknown rack.';
        let cloudId = s.session.cloudId;
        if (!cloudId) {
          const started = await supabase.rpc('start_scan_session', {
            p_type: s.session.type,
            p_rack_id: rackRow.id,
          });
          if (started.error) {
            return friendlyError(started.error, 'Could not start session.');
          }
          const rec = Array.isArray(started.data) ? started.data[0] : started.data;
          cloudId = rec?.id || null;
          if (!cloudId) return 'Could not start session.';
          setSession(prev => (prev ? {...prev, cloudId, rack: rackCode} : prev));
          snap.current.session = {
            ...s.session,
            cloudId,
            rack: rackCode,
          };
        }
        const sku: Sku = {
          id: old.id,
          barcode: old.barcode,
          code: skuCode,
          name,
          pack,
        };
        writing.current = true;
        try {
          const changed =
            name !== old.name || skuCode !== old.code || pack !== old.pack;
          const actor = s.users.find(u => u.id === s.meId);
          if (changed && actor?.perms.edit_sku) {
            const {error} = await supabase
              .from('skus')
              .update({name, sku_code: skuCode, pack_qty: pack})
              .eq('id', old.id);
            if (error) return friendlyError(error, 'Could not update item.');
            const nextSkus = s.skus.map(x => (x.id === old.id ? sku : x));
            snap.current.skus = nextSkus;
            setSkus(nextSkus);
          } else if (changed && (name !== old.name || skuCode !== old.code)) {
            return 'You cannot rename this item.';
          }
          const {data, error} = await supabase.rpc('apply_movement', {
            p_session_id: cloudId,
            p_rack_id: rackRow.id,
            p_sku_id: sku.id,
            p_type: s.session.type,
            p_qty: units,
            p_pack_mode: box,
            p_adjust_add: true,
          });
          if (error) return friendlyError(error, 'Could not write movement.');
          const rec = Array.isArray(data) ? data[0] : data;
          await refreshInventory();
          finishWrite(
            s.session.type,
            rackCode,
            sku,
            units,
            box,
            box ? count : undefined,
            rec?.qty_after ??
              (s.session.type === 'out'
                ? (s.stock[rackCode]?.[sku.code] || 0) - units
                : (s.stock[rackCode]?.[sku.code] || 0) + units),
          );
          return null;
        } finally {
          writing.current = false;
        }
      },
      setMode: next => {
        const prev = snap.current.mode;
        if (prev === next) return;
        setMode(next);
        setSession(sess => {
          if (!sess?.draft) return sess;
          const d = sess.draft;
          if (next === 'box') {
            return {
              ...sess,
              draft: {
                ...d,
                qty: 1,
                pack: d.pack > 1 ? d.pack : 0,
              },
            };
          }
          const units =
            d.pack > 1 ? Math.max(1, d.qty * d.pack) : Math.max(1, d.qty);
          return {...sess, draft: {...d, qty: units}};
        });
        vibrateLight();
        say(
          next === 'box'
            ? 'Box mode. Enter how many boxes, and how many units are in each box.'
            : 'Unit mode. Enter how many pieces. Pack size is not needed.',
        );
      },
      toggleTorch: () => {
        setTorch(v => {
          const on = !v;
          vibrateLight();
          say(on ? 'Torch on.' : 'Torch off.');
          return on;
        });
      },
      undoLast: async () => {
        const s = snap.current;
        const sess = s.session;
        const actor = s.users.find(u => u.id === s.meId);
        if (!sess?.lines.length) {
          say('Nothing to undo in this session.');
          return;
        }
        if (!actor?.perms.undo_own) {
          say('You do not have undo_own.');
          return;
        }
        const last = sess.lines[sess.lines.length - 1];
        const sku = s.skus.find(x => x.id === last.skuId || x.code === last.code);
        const rackRow = s.racks.find(
          r => r.id === last.rackId || r.code === last.rackCode || r.code === sess.rack,
        );
        if (!sku || !rackRow || !sess.cloudId) {
          say('Could not undo this line.');
          return;
        }
        if (writing.current) return;
        writing.current = true;
        try {
          const {data, error} = await supabase.rpc('apply_movement', {
            p_session_id: sess.cloudId,
            p_rack_id: rackRow.id,
            p_sku_id: sku.id,
            p_type: 'adjust',
            p_qty: last.qty,
            p_pack_mode: false,
            p_adjust_add: last.type === 'out',
          });
          if (error) {
            say(friendlyError(error, 'Could not undo.'));
            return;
          }
          const rec = Array.isArray(data) ? data[0] : data;
          await refreshInventory();
          finishWrite(
            'adjust',
            rackRow.code,
            sku,
            last.qty,
            false,
            undefined,
            rec?.qty_after ??
              (last.type === 'out'
                ? (s.stock[rackRow.code]?.[sku.code] || 0) + last.qty
                : (s.stock[rackRow.code]?.[sku.code] || 0) - last.qty),
          );
        } finally {
          writing.current = false;
        }
      },
      clearSession: () => {
        endCloudSession(snap.current.session?.cloudId);
        setSession(null);
        setBanner(null);
        setSheet(null);
        setPendingCreate(null);
      },
      setBanner,
      setSheet,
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
        const meId = snap.current.meId;
        if (!id || !meId) return 'Not signed in.';
        const {data, error} = await supabase
          .from('racks')
          .insert({
            godown_id: id,
            code: c,
            zone: zone.trim(),
            note: note.trim(),
            created_by: meId,
          })
          .select('id, code, zone, note')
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
          (n, q) => n + q,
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
      addSku: async ({barcode, name, code, pack, applyScan}) => {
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
          .select('id, barcode, sku_code, name, pack_qty')
          .single();
        if (error) return friendlyError(error, 'Could not create item.');
        const sku = mapSku(data);
        const next = [...s.skus, sku];
        snap.current.skus = next;
        setSkus(next);
        if (applyScan) {
          placeDraft(sku, s.session?.rack || null);
        } else {
          vibrateSuccess();
          say(`${n} saved to catalog.`);
        }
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
      clearPendingCreate: () => setPendingCreate(null),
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
      now,
    }),
    [
      ready,
      godownName,
      meId,
      users,
      racks,
      skus,
      stock,
      movements,
      session,
      mode,
      torch,
      banner,
      sheet,
      toast,
      audit,
      lastUsedRack,
      pendingCreate,
      me,
      cloudBusy,
      cloudSyncedAt,
      cloudError,
      refreshCloud,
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
