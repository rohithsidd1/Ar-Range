import {planGo} from '../../navigation/go';
import {planForPushTarget} from '../routing';
import {
  navigateToPushTarget,
  routeForPush,
  type PushData,
} from '../routing';
import type {AppStore, Sheet, SheetLine, User} from '../../store/types';

const perms = (list: string[]) => {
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
    ] as const
  ).forEach(k => {
    p[k] = (list as string[]).includes(k);
  });
  return p;
};

const picker: User = {
  id: 'p1',
  name: 'Picker',
  email: 'p@test.local',
  template: 'Picker',
  active: true,
  last: 'Never',
  perms: perms(['pick_sheet']),
};

const staff: User = {
  id: 's1',
  name: 'Staff',
  email: 's@test.local',
  template: 'Manager',
  active: true,
  last: 'Never',
  perms: perms(['create_sheet', 'manage_users']),
};

const line = (id: string, status: SheetLine['status']): SheetLine => ({
  id,
  sheetId: 'sh1',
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
  status,
  pickedQty: null,
  confirmedAt: null,
  confirmedBy: null,
  movementId: null,
  replacedByLineId: null,
});

const sheet = (overrides: Partial<Sheet> = {}): Sheet => ({
  id: 'sh1',
  type: 'in',
  number: 'IN-0001',
  status: 'assigned',
  createdBy: 's1',
  createdByName: 'Staff',
  assignedTo: 'p1',
  assignedToName: 'Picker',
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
  lines: [line('l1', 'pending')],
  ...overrides,
});

const makeApp = (me: User, overrides: Partial<AppStore> = {}): AppStore =>
  ({
    meId: me.id,
    me,
    isPickerOnly: () => me.template === 'Picker',
    sheetById: (id: string) => (id === 'sh1' ? sheet() : undefined),
    skuByBar: (_barcode: string) => undefined,
    requests: [],
    skus: [],
    ...overrides,
  } as unknown as AppStore);

describe('routeForPush', () => {
  const sheetKinds = [
    'sheet_assigned',
    'sheet_reassigned',
    'sheet_cancelled',
    'sheet_completed',
    'sheet_picked',
    'issue_resolved',
  ];

  it.each(sheetKinds)('staff: %s → SheetDetail', kind => {
    const app = makeApp(staff);
    const target = routeForPush(app, {kind, sheetId: 'sh1'} satisfies PushData);
    expect(target).toEqual({
      picker: false,
      screen: 'SheetDetail',
      params: {id: 'sh1'},
    });
  });

  it.each(sheetKinds)('picker: %s → PickerHome', kind => {
    const app = makeApp(picker);
    const target = routeForPush(app, {kind, sheetId: 'sh1'} satisfies PushData);
    expect(target).toEqual({
      picker: true,
      screen: 'PickerHome',
      params: undefined,
    });
  });

  it('picker: sheet kind with pending line → PickerLine', () => {
    const app = makeApp(picker, {
      sheetById: (id: string) => (id === 'sh1' ? sheet() : undefined),
    });
    const target = routeForPush(app, {
      kind: 'sheet_assigned',
      sheetId: 'sh1',
      lineId: 'l1',
    } satisfies PushData);
    expect(target).toEqual({
      picker: true,
      screen: 'PickerLine',
      params: {lineId: 'l1'},
    });
  });

  it('picker: sheet kind with done line → PickerHome', () => {
    const app = makeApp(picker, {
      sheetById: (id: string) =>
        id === 'sh1' ? sheet({lines: [line('l1', 'done')]}) : undefined,
    });
    const target = routeForPush(app, {
      kind: 'sheet_assigned',
      sheetId: 'sh1',
      lineId: 'l1',
    } satisfies PushData);
    expect(target).toEqual({
      picker: true,
      screen: 'PickerHome',
      params: undefined,
    });
  });

  it('staff: sheet kind without sheetId → null', () => {
    const app = makeApp(staff);
    expect(routeForPush(app, {kind: 'sheet_assigned'})).toBeNull();
  });

  it('staff: line_escalated → Inbox {issueId}', () => {
    const app = makeApp(staff);
    const target = routeForPush(app, {
      kind: 'line_escalated',
      issueId: 'i1',
    } satisfies PushData);
    expect(target).toEqual({
      picker: false,
      screen: 'Inbox',
      params: {issueId: 'i1'},
    });
  });

  it('picker: line_escalated → PickerHome', () => {
    const app = makeApp(picker);
    const target = routeForPush(app, {
      kind: 'line_escalated',
      issueId: 'i1',
    } satisfies PushData);
    expect(target).toEqual({
      picker: true,
      screen: 'PickerHome',
      params: undefined,
    });
  });

  it('staff: catalog_request → Inbox {requestId}', () => {
    const app = makeApp(staff);
    const target = routeForPush(app, {
      kind: 'catalog_request',
      requestId: 'q1',
    } satisfies PushData);
    expect(target).toEqual({
      picker: false,
      screen: 'Inbox',
      params: {requestId: 'q1'},
    });
  });

  it('picker: catalog_request → PickerHome', () => {
    const app = makeApp(picker);
    const target = routeForPush(app, {
      kind: 'catalog_request',
      requestId: 'q1',
    } satisfies PushData);
    expect(target).toEqual({
      picker: true,
      screen: 'PickerHome',
      params: undefined,
    });
  });

  it('staff: catalog_approved with sku → Sku', () => {
    const app = makeApp(staff, {
      requests: [
        {
          id: 'q1',
          requestedBy: 'p1',
          requestedByName: 'Picker',
          barcode: '8900000000001',
          name: 'Item',
          skuCode: 'SKU1',
          packQty: 1,
          note: '',
          status: 'approved',
          reviewedBy: null,
          reviewedAt: null,
          rejectReason: null,
          createdSkuId: 'sku1',
          createdAt: '2026-09-30T10:00:00Z',
        },
      ],
      skus: [
        {
          id: 'sku1',
          barcode: '8900000000001',
          code: 'SKU1',
          name: 'Item',
          pack: 1,
          imagePath: null,
        },
      ],
    });
    const target = routeForPush(app, {
      kind: 'catalog_approved',
      requestId: 'q1',
    } satisfies PushData);
    expect(target).toEqual({
      picker: false,
      screen: 'Sku',
      params: {code: 'SKU1'},
    });
  });

  it('staff: catalog_rejected without sku → Stock tab root', () => {
    const app = makeApp(staff, {
      requests: [
        {
          id: 'q1',
          requestedBy: 'p1',
          requestedByName: 'Picker',
          barcode: '8900000000001',
          name: 'Item',
          skuCode: 'SKU1',
          packQty: 1,
          note: '',
          status: 'rejected',
          reviewedBy: null,
          reviewedAt: null,
          rejectReason: 'dup',
          createdSkuId: null,
          createdAt: '2026-09-30T10:00:00Z',
        },
      ],
      skus: [],
    });
    const target = routeForPush(app, {
      kind: 'catalog_rejected',
      requestId: 'q1',
    } satisfies PushData);
    // Catalog is a Stock sub-tab now, so the fallback is the Stock root.
    expect(target).toEqual({
      picker: false,
      screen: 'Stock',
      params: undefined,
    });
  });

  it('picker: catalog_approved → PickerHome', () => {
    const app = makeApp(picker);
    const target = routeForPush(app, {
      kind: 'catalog_approved',
      requestId: 'q1',
    } satisfies PushData);
    expect(target).toEqual({
      picker: true,
      screen: 'PickerHome',
      params: undefined,
    });
  });

  it('unknown kind → null', () => {
    const app = makeApp(staff);
    expect(routeForPush(app, {kind: 'mystery'})).toBeNull();
  });
});

describe('push targets resolve through the same plan useGo uses', () => {
  it.each([
    ['SheetDetail', {id: 'sh1'}, {kind: 'direct', name: 'SheetDetail', params: {id: 'sh1'}}],
    ['Inbox', {issueId: 'i1'}, {kind: 'tab', tab: 'InboxTab', params: {issueId: 'i1'}}],
    ['Sku', {code: 'SKU1'}, {kind: 'direct', name: 'Sku', params: {code: 'SKU1'}}],
    ['Stock', undefined, {kind: 'tab', tab: 'StockTab'}],
  ] as const)('%s plans like go()', (screen, params, plan) => {
    expect(params === undefined ? planGo(screen) : planGo(screen, params)).toEqual(plan);
  });
});

describe('navigateToPushTarget', () => {
  const spy = () => {
    const calls: Array<[string, object | undefined]> = [];
    return {
      calls,
      navigation: {
        navigate: (name: string, params?: object) => {
          calls.push([name, params]);
        },
      },
    };
  };

  it('picker PickerHome navigates without params', () => {
    const {calls, navigation} = spy();
    navigateToPushTarget(navigation, {
      picker: true,
      screen: 'PickerHome',
      params: undefined,
    });
    expect(calls).toEqual([['PickerHome', undefined]]);
  });

  it('picker PickerLine carries the line id', () => {
    const {calls, navigation} = spy();
    navigateToPushTarget(navigation, {
      picker: true,
      screen: 'PickerLine',
      params: {lineId: 'l1'},
    });
    expect(calls).toEqual([['PickerLine', {lineId: 'l1'}]]);
  });

  it('staff target navigates by root-screen name', () => {
    const {calls, navigation} = spy();
    navigateToPushTarget(navigation, {
      picker: false,
      screen: 'SheetDetail',
      params: {id: 'sh1'},
    });
    expect(calls).toEqual([['SheetDetail', {id: 'sh1'}]]);
  });

  it('a push for a tab root switches tabs', () => {
    const {calls, navigation} = spy();
    navigateToPushTarget(navigation, {
      picker: false,
      screen: 'Inbox',
      params: {issueId: 'i1'},
    });
    expect(calls).toEqual([
      ['Tabs', {screen: 'InboxTab', params: {issueId: 'i1'}}],
    ]);
  });

  it('a push for the Stock root switches to the Stock tab', () => {
    const {calls, navigation} = spy();
    navigateToPushTarget(navigation, {
      picker: false,
      screen: 'Stock',
      params: undefined,
    });
    expect(calls).toEqual([['Tabs', {screen: 'StockTab'}]]);
  });
});

/**
 * THE PENDING-ROUTE GATE WALKS THE SAME PATH `useGo` DOES.
 *
 * `PendingRouteGate` (App.tsx) is the one consumer of `routeForPush`, and it
 * navigates with `navigateToPushTarget` rather than `useGo` — it runs before
 * any screen is mounted, so it has a bare navigation object and no hook to
 * call. Both run the target through `planGo`, so the gate and the screens
 * cannot drift.
 *
 * So this is one test per notification kind, and it asserts the strong thing:
 * for every kind and both shells, the call the gate makes is the call
 * `planGo` — the function behind `useGo` — would make for that screen.
 */
describe('the pending-route gate lands where useGo would', () => {
  const spy = () => {
    const calls: Array<[string, object | undefined]> = [];
    return {
      calls,
      navigation: {
        navigate: (name: string, params?: object) => {
          calls.push([name, params]);
        },
      },
    };
  };

  /** Every kind the edge function can send, with the data it carries. */
  const KINDS: Array<{kind: string; data: PushData}> = [
    {kind: 'sheet_assigned', data: {kind: 'sheet_assigned', sheetId: 'sh1'}},
    {kind: 'sheet_reassigned', data: {kind: 'sheet_reassigned', sheetId: 'sh1'}},
    {kind: 'sheet_cancelled', data: {kind: 'sheet_cancelled', sheetId: 'sh1'}},
    {kind: 'sheet_completed', data: {kind: 'sheet_completed', sheetId: 'sh1'}},
    {kind: 'sheet_picked', data: {kind: 'sheet_picked', sheetId: 'sh1'}},
    {kind: 'issue_resolved', data: {kind: 'issue_resolved', sheetId: 'sh1'}},
    {kind: 'line_escalated', data: {kind: 'line_escalated', issueId: 'i1'}},
    {kind: 'catalog_request', data: {kind: 'catalog_request', requestId: 'q1'}},
    {kind: 'catalog_rejected', data: {kind: 'catalog_rejected', requestId: 'q1'}},
  ];

  /** The navigate call `useGo` would make for a screen + params. */
  const goCalls = (screen: string, params?: object): Array<[string, object | undefined]> => {
    const plan = params === undefined ? planGo(screen) : planGo(screen, params);
    if (plan.kind === 'direct') {
      return [[plan.name, plan.params]];
    }
    return [
      plan.params === undefined
        ? ['Tabs', {screen: plan.tab}]
        : ['Tabs', {screen: plan.tab, params: plan.params}],
    ];
  };

  it.each(KINDS)('staff: $kind resolves like go()', ({data}) => {
    const app = makeApp(staff);
    const target = routeForPush(app, data);
    expect(target).not.toBeNull();
    if (!target || target.picker) throw new Error('expected a staff target');

    const {calls, navigation} = spy();
    navigateToPushTarget(navigation, target);

    // The gate's call is the call `useGo` would make for that screen.
    expect(calls).toEqual(goCalls(target.screen, target.params));
  });

  it.each(KINDS)('picker: $kind goes straight to a picker screen, with no tab', ({data}) => {
    const app = makeApp(picker);
    const target = routeForPush(app, data);
    expect(target).not.toBeNull();
    if (!target?.picker) throw new Error('expected a picker target');

    const {calls, navigation} = spy();
    navigateToPushTarget(navigation, target);

    // The picker stack has no tabs, so the walk must stay direct — naming a
    // tab here would navigate to a route the stack does not have.
    expect(planGo(target.screen, target.params).kind).toBe('direct');
    expect(calls).toEqual([
      target.screen === 'PickerLine'
        ? ['PickerLine', target.params]
        : ['PickerHome', undefined],
    ]);
  });
});

/**
 * THE TOAST'S `View` WALKS THE SAME TARGET.
 *
 * `5 — In-app toast` gives the in-app pill an action, and the store cannot
 * navigate from where it raises one — so it asks for a *plan*. These are the
 * per-kind assertions that the plan is the walk `PendingRouteGate` performs
 * and `useGo` would perform, which is the only way "View" and the notification
 * centre can be made to agree.
 */
describe('planForPushTarget — the in-app toast\'s destination', () => {
  const app = () => makeApp(staff);
  /** The target the same input resolves to. */
  const targetFor = (a: AppStore, kind: string, rest: object) => {
    const t = routeForPush(a, {kind, ...rest} as PushData);
    if (!t || t.picker) throw new Error('expected a staff target');
    return t;
  };

  it.each([
    ['sheet_assigned', {sheetId: 'sh1'}],
    ['sheet_completed', {sheetId: 'sh1'}],
    ['line_escalated', {issueId: 'i1'}],
    ['catalog_request', {requestId: 'q1'}],
  ] as const)('%s plans like go()', (kind, rest) => {
    const plan = planForPushTarget(app(), {kind, ...rest});
    const target = targetFor(app(), kind, rest);
    expect(plan).toEqual(
      planGo(target.screen, target.params ?? undefined),
    );
  });

  it('a picker gets a direct walk, never a tab', () => {
    const plan = planForPushTarget(makeApp(picker), {
      kind: 'sheet_assigned',
      sheetId: 'sh1',
    });
    expect(plan).toEqual({kind: 'direct', name: 'PickerHome'});
  });

  it('an unroutable notification yields no plan, so the pill has no action', () => {
    // A sheet kind with no sheet id is dropped by `routeForPush`; the toast
    // must then print with no `View` rather than navigate nowhere.
    expect(planForPushTarget(app(), {kind: 'sheet_assigned'})).toBeNull();
    expect(planForPushTarget(app(), {kind: 'mystery'})).toBeNull();
  });

  it('the same input always produces the same walk the gate performs', () => {
    const a = app();
    const data = {kind: 'sheet_assigned', sheetId: 'sh1'} satisfies PushData;
    const target = routeForPush(a, data);
    const plan = planForPushTarget(a, data);
    expect(target).not.toBeNull();
    if (!target || target.picker) throw new Error('expected a staff target');
    const {calls, navigation} = (() => {
      const c: Array<[string, object | undefined]> = [];
      return {
        calls: c,
        navigation: {navigate: (n: string, p?: object) => void c.push([n, p])},
      };
    })();
    navigateToPushTarget(navigation, target);
    expect(plan?.kind).toBe('direct');
    expect(calls).toEqual([[target.screen, target.params]]);
  });
});
