import {
  navigateToPushTarget,
  routeForPush,
  tabForScreen,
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
      tab: 'Home',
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
      tab: 'Inbox',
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
      tab: 'Inbox',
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
      tab: 'Home',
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
      tab: 'Stock',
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

describe('tabForScreen', () => {
  it.each([
    ['SheetDetail', 'Home'],
    ['Sku', 'Home'],
    ['Inbox', 'Inbox'],
    ['CreateSku', 'Stock'],
    ['RackQr', 'Stock'],
    ['Settings', 'More'],
    ['Users', 'More'],
  ] as const)('%s belongs to the %s tab', (screen, tab) => {
    expect(tabForScreen(screen)).toBe(tab);
  });

  it('falls back to Home for an unknown screen', () => {
    expect(tabForScreen('Mystery')).toBe('Home');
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

  it('staff target switches tab and nests the screen in one call', () => {
    const {calls, navigation} = spy();
    navigateToPushTarget(navigation, {
      picker: false,
      tab: 'Home',
      screen: 'SheetDetail',
      params: {id: 'sh1'},
    });
    expect(calls).toEqual([
      ['Home', {screen: 'SheetDetail', params: {id: 'sh1'}}],
    ]);
  });

  it('a push for a screen owned by Stock lands on the Stock tab', () => {
    const {calls, navigation} = spy();
    navigateToPushTarget(navigation, {
      picker: false,
      tab: 'Stock',
      screen: 'Stock',
      params: undefined,
    });
    expect(calls).toEqual([['Stock', {screen: 'Stock', params: undefined}]]);
  });
});
