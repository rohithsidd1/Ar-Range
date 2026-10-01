import {
  isPickerOnly,
  racksHolding,
  sheetActions,
  sheetDerived,
} from '../selectors';
import type {Permission, Rack, Sheet, SheetLine, StockMap, User} from '../types';

const perms = (list: Permission[]) => {
  const p = {} as User['perms'];
  (
    [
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
    ] as Permission[]
  ).forEach(k => {
    p[k] = list.includes(k);
  });
  return p;
};

const makeUser = (
  id: string,
  template: User['template'],
  ticks: Permission[],
): User => ({
  id,
  name: `User ${id}`,
  email: `${id}@test.local`,
  template,
  active: true,
  last: 'Never',
  perms: perms(ticks),
});

const makeLine = (
  id: string,
  overrides: Partial<SheetLine> = {},
): SheetLine => ({
  id,
  sheetId: 's1',
  position: 1,
  skuId: 'sku1',
  skuCode: 'SKU1',
  skuName: 'Item',
  barcode: '8900000000001',
  rackId: 'r1',
  rackCode: 'A-01',
  qtyUnits: 10,
  packMode: false,
  packQty: 1,
  boxCount: null,
  status: 'pending',
  pickedQty: null,
  confirmedAt: null,
  confirmedBy: null,
  movementId: null,
  replacedByLineId: null,
  ...overrides,
});

const makeSheet = (overrides: Partial<Sheet> = {}): Sheet => ({
  id: 's1',
  type: 'in',
  number: 'IN-0001',
  status: 'draft',
  createdBy: 'u1',
  createdByName: 'Creator',
  assignedTo: null,
  assignedToName: null,
  assignedAt: null,
  startedAt: null,
  pickedAt: null,
  completedAt: null,
  completedBy: null,
  completedByName: null,
  cancelledAt: null,
  cancelledBy: null,
  cancelledByName: null,
  cancelReason: null,
  note: '',
  createdAt: '2026-09-30T10:00:00Z',
  updatedAt: '2026-09-30T10:00:00Z',
  lines: [],
  ...overrides,
});

const keys = (actions: Array<{key: string}>) => actions.map(a => a.key);

describe('sheetActions', () => {
  const creator = makeUser('u1', 'FloorManager', [
    'create_sheet',
    'assign_sheet',
    'confirm_receipt',
    'resolve_issue',
    'request_catalog',
    'find_stock',
  ]);
  const manager = makeUser('u2', 'Manager', [
    'create_sheet',
    'assign_sheet',
    'confirm_receipt',
    'resolve_issue',
    'approve_catalog',
    'manage_users',
  ]);
  const picker = makeUser('u3', 'Picker', ['pick_sheet']);
  const canFor = (u: User) => (p: Permission) => !!u.perms[p];
  const none = (_p: Permission) => false;

  it('draft: creator sees continue + cancel', () => {
    const s = makeSheet({status: 'draft', createdBy: 'u1'});
    expect(keys(sheetActions(s, creator, canFor(creator)))).toEqual([
      'continue',
      'cancel',
    ]);
  });

  it('draft: non-creator manager sees continue + cancel', () => {
    const s = makeSheet({status: 'draft', createdBy: 'u1'});
    expect(keys(sheetActions(s, manager, canFor(manager)))).toEqual([
      'continue',
      'cancel',
    ]);
  });

  it('draft: unrelated user sees nothing', () => {
    const s = makeSheet({status: 'draft', createdBy: 'u1'});
    expect(sheetActions(s, picker, canFor(picker))).toEqual([]);
  });

  it('open: assign_sheet holder sees assign first', () => {
    const s = makeSheet({status: 'open', createdBy: 'u1'});
    expect(keys(sheetActions(s, creator, canFor(creator)))).toEqual([
      'assign',
      'addLines',
      'cancel',
    ]);
  });

  it('open: creator without assign_sheet sees addLines + cancel', () => {
    const s = makeSheet({status: 'open', createdBy: 'u1'});
    const noAssign = makeUser('u1', 'FloorManager', ['create_sheet']);
    expect(keys(sheetActions(s, noAssign, canFor(noAssign)))).toEqual([
      'addLines',
      'cancel',
    ]);
  });

  it('open: unrelated user sees nothing', () => {
    const s = makeSheet({status: 'open', createdBy: 'u1'});
    expect(sheetActions(s, picker, canFor(picker))).toEqual([]);
  });

  it('assigned: assign_sheet holder sees reassign + takeBack + cancel', () => {
    const s = makeSheet({status: 'assigned', createdBy: 'u1'});
    expect(keys(sheetActions(s, creator, canFor(creator)))).toEqual([
      'reassign',
      'takeBack',
      'cancel',
    ]);
  });

  it('assigned: non-assign user sees nothing', () => {
    const s = makeSheet({status: 'assigned', createdBy: 'u1'});
    expect(sheetActions(s, picker, canFor(picker))).toEqual([]);
  });

  it('in_progress: cancel disabled with caption when a line is done', () => {
    const s = makeSheet({
      status: 'in_progress',
      createdBy: 'u1',
      lines: [makeLine('l1', {status: 'done'})],
    });
    const actions = sheetActions(s, creator, canFor(creator));
    expect(keys(actions)).toEqual(['reassign', 'takeBack', 'cancel']);
    const cancel = actions.find(a => a.key === 'cancel');
    expect(cancel?.disabled).toBe(true);
    expect(cancel?.caption).toContain('1 line already moved stock');
  });

  it('in_progress: cancel enabled when no line is done', () => {
    const s = makeSheet({
      status: 'in_progress',
      createdBy: 'u1',
      lines: [makeLine('l1', {status: 'pending'})],
    });
    const actions = sheetActions(s, creator, canFor(creator));
    const cancel = actions.find(a => a.key === 'cancel');
    expect(cancel?.disabled).toBeFalsy();
  });

  it('picked: confirm_receipt holder sees received', () => {
    const s = makeSheet({status: 'picked', type: 'out', createdBy: 'u1'});
    expect(keys(sheetActions(s, creator, canFor(creator)))).toEqual(['received']);
  });

  it('picked: non-confirm user sees nothing', () => {
    const s = makeSheet({status: 'picked', type: 'out', createdBy: 'u1'});
    expect(sheetActions(s, picker, canFor(picker))).toEqual([]);
  });

  it('completed: nobody sees anything', () => {
    const s = makeSheet({status: 'completed', createdBy: 'u1'});
    expect(sheetActions(s, creator, canFor(creator))).toEqual([]);
  });

  it('no permissions at all: nothing', () => {
    const s = makeSheet({status: 'open', createdBy: 'u1'});
    const nobody = makeUser('u9', 'Custom', []);
    expect(sheetActions(s, nobody, none)).toEqual([]);
  });
});

describe('sheetDerived', () => {
  it('counts live lines, done, remaining, units, first rack', () => {
    const s = makeSheet({
      lines: [
        makeLine('l1', {status: 'done', qtyUnits: 10, rackCode: 'B-12', position: 2}),
        makeLine('l2', {status: 'pending', qtyUnits: 5, rackCode: 'A-01', position: 1}),
        makeLine('l3', {status: 'cancelled', qtyUnits: 99, rackCode: 'C-04'}),
        makeLine('l4', {status: 'escalated', qtyUnits: 3, rackCode: 'A-01'}),
      ],
    });
    const d = sheetDerived(s);
    expect(d.totalLines).toBe(3);
    expect(d.doneLines).toBe(1);
    expect(d.remainingLines).toBe(2);
    expect(d.totalUnits).toBe(18);
    expect(d.firstRackCode).toBe('A-01');
  });

  it('empty sheet: zeroed', () => {
    const d = sheetDerived(makeSheet({lines: []}));
    expect(d.totalLines).toBe(0);
    expect(d.firstRackCode).toBe('');
  });
});

describe('racksHolding', () => {
  const racks: Rack[] = [
    {id: 'r1', code: 'A-01', zone: 'A', note: '', fillLevel: 0, qrToken: 't1', fillUpdatedAt: null, archivedAt: null},
    {id: 'r2', code: 'B-12', zone: 'B', note: '', fillLevel: 0, qrToken: 't2', fillUpdatedAt: null, archivedAt: null},
    {id: 'r3', code: 'C-04', zone: 'C', note: '', fillLevel: 0, qrToken: 't3', fillUpdatedAt: null, archivedAt: null},
  ];
  const stock: StockMap = {
    'A-01': {SKU1: {onHand: 5, reserved: 0, available: 5, incoming: 0}},
    'B-12': {SKU1: {onHand: 20, reserved: 5, available: 15, incoming: 0}},
    'C-04': {SKU1: {onHand: 0, reserved: 0, available: 0, incoming: 0}},
  };

  it('returns only racks with on-hand, sorted by available desc', () => {
    const out = racksHolding(racks, stock, 'SKU1');
    expect(out.map(r => r.code)).toEqual(['B-12', 'A-01']);
  });

  it('empty when no rack holds the sku', () => {
    expect(racksHolding(racks, stock, 'NOPE')).toEqual([]);
  });
});

describe('isPickerOnly', () => {
  it('picker template is picker-only', () => {
    expect(isPickerOnly(makeUser('u1', 'Picker', ['pick_sheet']))).toBe(true);
  });

  it('admin is not picker-only', () => {
    expect(isPickerOnly(makeUser('u1', 'Admin', []))).toBe(false);
  });

  it('manager with explicit pick tick is not picker-only (has create_sheet)', () => {
    const m = makeUser('u1', 'Manager', ['pick_sheet', 'create_sheet']);
    expect(isPickerOnly(m)).toBe(false);
  });

  it('custom with only pick_sheet is picker-only', () => {
    const c = makeUser('u1', 'Custom', ['pick_sheet']);
    expect(isPickerOnly(c)).toBe(true);
  });

  it('custom with pick_sheet + manage_users is not picker-only', () => {
    const c = makeUser('u1', 'Custom', ['pick_sheet', 'manage_users']);
    expect(isPickerOnly(c)).toBe(false);
  });

  it('null user is not picker-only', () => {
    expect(isPickerOnly(null)).toBe(false);
  });
});
