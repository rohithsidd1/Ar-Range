import {stamp, todayLabel} from '../store/persist';
import type {
  Movement,
  Permission,
  Rack,
  RoleTemplate,
  Sku,
  User,
} from '../store/types';

import {supabase} from './supabase';

export type StockMap = Record<string, Record<string, number>>;

export type GodownSnapshot = {
  meId: string;
  godownId: string;
  godownName: string;
  users: User[];
  racks: Rack[];
  skus: Sku[];
  stock: StockMap;
  movements: Movement[];
  audit: string;
};

export function snapshotSummary(data: GodownSnapshot): string {
  const units = data.racks.reduce((n, r) => {
    const row = data.stock[r.code] || {};
    return n + Object.values(row).reduce((a, b) => a + b, 0);
  }, 0);
  const today = data.movements.filter(m => m.day === todayLabel()).length;
  const people = data.users.filter(u => u.active).length;
  return `Live. ${data.racks.length} racks · ${units} units · ${data.skus.length} SKUs · ${today} today · ${people} people.`;
}

type ProfileRow = {
  id: string;
  org_id: string;
  godown_id: string;
  full_name: string;
  email: string;
  role_template: 'admin' | 'supervisor' | 'floor' | 'custom';
  active: boolean;
  last_seen_at: string | null;
};

type RackRow = {
  id: string;
  code: string;
  zone: string | null;
  note: string | null;
};

type SkuRow = {
  id: string;
  barcode: string;
  sku_code: string;
  name: string;
  pack_qty: number;
};

type StockRow = {
  qty_on_hand: number;
  rack_id: string;
  sku_id: string;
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
  if (t === 'supervisor') return 'Supervisor';
  if (t === 'floor') return 'Floor';
  return 'Custom';
};

export const toDbTemplate = (
  t: RoleTemplate,
): ProfileRow['role_template'] => {
  if (t === 'Admin') return 'admin';
  if (t === 'Supervisor') return 'supervisor';
  if (t === 'Floor') return 'floor';
  return 'custom';
};

export const friendlyError = (
  err: {message?: string; code?: string} | null | undefined,
  fallback: string,
) => {
  const m = err?.message || '';
  if (!m) return fallback;
  if (/network request failed|failed to fetch|network/i.test(m)) {
    return 'No internet. Try again.';
  }
  if (/invalid login/i.test(m)) return 'Wrong email or password.';
  if (/email not confirmed/i.test(m)) {
    return 'Confirm this email in the dashboard first.';
  }
  if (err?.code === '23505' || /duplicate key/i.test(m)) {
    if (/barcode/i.test(m)) return 'That barcode already exists.';
    if (/sku_code/i.test(m)) return 'That SKU code already exists.';
    if (/racks/i.test(m) || /code/i.test(m)) {
      return 'That rack code already exists.';
    }
    if (/email/i.test(m)) return 'That email already exists.';
    return fallback;
  }
  return m
    .replace(/^.*error:\s*/i, '')
    .replace(/^P0001:\s*/i, '')
    .replace(/\s+/g, ' ')
    .trim();
};

const lastLabel = (iso: string | null) => {
  if (!iso) return 'Never';
  const d = new Date(iso);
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
    email: row.email,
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
});

export const mapSku = (row: SkuRow): Sku => ({
  id: row.id,
  barcode: row.barcode,
  code: row.sku_code,
  name: row.name,
  pack: row.pack_qty,
});

export const mapMovement = (row: MoveRow): Movement => {
  const when = stamp(new Date(row.created_at));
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
  };
};

const buildStock = (
  rows: StockRow[],
  racks: Rack[],
  skus: Sku[],
): StockMap => {
  const rackById = Object.fromEntries(racks.map(r => [r.id, r.code]));
  const skuById = Object.fromEntries(skus.map(s => [s.id, s.code]));
  const stock: StockMap = {};
  rows.forEach(row => {
    const rack = rackById[row.rack_id];
    const sku = skuById[row.sku_id];
    if (!rack || !sku) return;
    if (!stock[rack]) stock[rack] = {};
    stock[rack][sku] = row.qty_on_hand;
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
    return {ok: false, error: friendlyError(profileErr, 'Could not load profile.')};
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
  const [
    godownRes,
    profilesRes,
    permsRes,
    racksRes,
    skusRes,
    stockRes,
    movesRes,
    auditRes,
  ] = await Promise.all([
    supabase.from('godowns').select('id, name').eq('id', me.godown_id).single(),
    supabase
      .from('profiles')
      .select(
        'id, org_id, godown_id, full_name, email, role_template, active, last_seen_at',
      )
      .eq('godown_id', me.godown_id)
      .order('full_name'),
    supabase.from('user_permissions').select('user_id, permission, granted'),
    supabase
      .from('racks')
      .select('id, code, zone, note')
      .eq('godown_id', me.godown_id)
      .is('archived_at', null)
      .order('code'),
    supabase
      .from('skus')
      .select('id, barcode, sku_code, name, pack_qty')
      .eq('godown_id', me.godown_id)
      .order('name'),
    supabase
      .from('rack_stock')
      .select('qty_on_hand, rack_id, sku_id')
      .eq('godown_id', me.godown_id),
    supabase
      .from('movements')
      .select(
        'id, type, sku_name, barcode, rack_code, qty, qty_before, qty_after, actor_name, created_at, pack_mode',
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
  ]);

  const firstErr =
    godownRes.error ||
    profilesRes.error ||
    permsRes.error ||
    racksRes.error ||
    skusRes.error ||
    stockRes.error ||
    movesRes.error ||
    auditRes.error;
  if (firstErr) {
    return {ok: false, error: friendlyError(firstErr, 'Could not load the godown.')};
  }

  const racks = ((racksRes.data || []) as RackRow[]).map(mapRack);
  const skus = ((skusRes.data || []) as SkuRow[]).map(mapSku);
  const permRows = (permsRes.data || []) as PermRow[];
  const users = ((profilesRes.data || []) as ProfileRow[]).map(row =>
    mapUser(row, permRows),
  );
  const audit = formatAudit(
    ((auditRes.data || [])[0] as AuditRow | undefined) || null,
    users,
  );

  return {
    ok: true,
    data: {
      meId: me.id,
      godownId: me.godown_id,
      godownName: (godownRes.data as {name: string} | null)?.name || '',
      users,
      racks,
      skus,
      stock: buildStock((stockRes.data || []) as StockRow[], racks, skus),
      movements: ((movesRes.data || []) as MoveRow[]).map(mapMovement),
      audit,
    },
  };
}

export async function loadInventory(
  godownId: string,
  racks: Rack[],
  skus: Sku[],
): Promise<{stock: StockMap; movements: Movement[]} | {error: string}> {
  const [stockRes, movesRes] = await Promise.all([
    supabase
      .from('rack_stock')
      .select('qty_on_hand, rack_id, sku_id')
      .eq('godown_id', godownId),
    supabase
      .from('movements')
      .select(
        'id, type, sku_name, barcode, rack_code, qty, qty_before, qty_after, actor_name, created_at, pack_mode',
      )
      .eq('godown_id', godownId)
      .order('created_at', {ascending: false})
      .limit(300),
  ]);
  if (stockRes.error || movesRes.error) {
    return {
      error: friendlyError(
        stockRes.error || movesRes.error,
        'Could not refresh stock.',
      ),
    };
  }
  return {
    stock: buildStock((stockRes.data || []) as StockRow[], racks, skus),
    movements: ((movesRes.data || []) as MoveRow[]).map(mapMovement),
  };
}

export async function loadPeople(): Promise<
  {users: User[]; audit: string} | {error: string}
> {
  const loaded = await loadGodown();
  if (!loaded.ok) return {error: loaded.error};
  return {users: loaded.data.users, audit: loaded.data.audit};
}
