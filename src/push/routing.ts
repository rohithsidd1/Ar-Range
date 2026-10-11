import {planGo, type GoPlan} from '../navigation/go';
import type {AppStore} from '../store/types';

export interface PushData {
  kind: string;
  sheetId?: string;
  lineId?: string;
  issueId?: string;
  requestId?: string;
  rackRequestId?: string;
}

/**
 * Where a push lands.
 *
 * Picker targets stay a bare screen name: the picker has one stack and no
 * tabs. Staff targets are root-stack screens, named directly — one stack
 * means no name is ambiguous any more, so there is no tab to resolve.
 */
export type PushTarget =
  | {picker: true; screen: 'PickerHome'; params: undefined}
  | {picker: true; screen: 'PickerLine'; params: {lineId: string}}
  | {
      picker: false;
      screen: 'SheetDetail';
      params: {id: string};
    }
  | {
      picker: false;
      screen: 'Inbox';
      params: {
        issueId?: string;
        requestId?: string;
        rackRequestId?: string;
        tab?: 'problems' | 'requests' | 'desk' | 'racks';
      };
    }
  | {picker: false; screen: 'Sku'; params: {code: string}}
  | {picker: false; screen: 'StockIn'; params: {sheetId: string}}
  | {picker: false; screen: 'Backlog'; params: undefined}
  | {picker: false; screen: 'Stock'; params: undefined};

/**
 * The navigation surface a push needs.
 *
 * Deliberately loose. Every real navigation object in the app is a
 * `NativeStackNavigationProp` or `BottomTabNavigationProp`, whose `navigate`
 * is a generic overload set keyed to its own param list; TypeScript cannot
 * prove such an overload set satisfies a non-generic
 * `(name: string, params?: object) => void`. Typing the parameter as
 * `{navigate: unknown}` accepts the real objects unchanged, and the single
 * narrowing cast then lives inside this function instead of at each call site.
 */
export type PushNavigation = {navigate: unknown};

/**
 * Perform a push target. The startup gate and the notifications list need this
 * exact walk, so it lives here once: written inline at both sites, the two
 * copies drifted apart.
 *
 * Staff targets run through the same `planGo` resolver `useGo` uses — a tab
 * root (Inbox, Stock) switches tabs, everything else navigates by root-screen
 * name — so the gate, the toast and the screens cannot disagree.
 */
export const navigateToPushTarget = (
  navigation: PushNavigation,
  target: PushTarget,
): void => {
  const nav = navigation as {
    navigate: (name: string, params?: object) => void;
  };
  if (target.picker) {
    if (target.screen === 'PickerLine') {
      nav.navigate('PickerLine', target.params);
    } else {
      nav.navigate('PickerHome');
    }
    return;
  }
  const plan =
    target.params === undefined
      ? planGo(target.screen)
      : planGo(target.screen, target.params);
  if (plan.kind === 'direct') {
    if (plan.params === undefined) nav.navigate(plan.name);
    else nav.navigate(plan.name, plan.params);
    return;
  }
  if (plan.params === undefined) nav.navigate('Tabs', {screen: plan.tab});
  else nav.navigate('Tabs', {screen: plan.tab, params: plan.params});
};

const SHEET_KINDS = new Set([
  'sheet_assigned',
  'sheet_reassigned',
  'sheet_cancelled',
  'sheet_completed',
  'sheet_picked',
  'issue_resolved',
]);

export const routeForPush = (
  app: Pick<
    AppStore,
    | 'isPickerOnly'
    | 'sheetById'
    | 'meId'
    | 'requests'
    | 'skus'
    | 'skuByBar'
    | 'rackRequests'
  >,
  data: PushData,
): PushTarget | null => {
  if (SHEET_KINDS.has(data.kind)) {
    if (!data.sheetId) return null;
    if (app.isPickerOnly()) {
      const sheet = app.sheetById(data.sheetId);
      const line =
        data.lineId != null
          ? (sheet?.lines.find(l => l.id === data.lineId) ?? null)
          : null;
      if (
        sheet &&
        sheet.assignedTo === app.meId &&
        line &&
        line.status === 'pending'
      ) {
        return {picker: true, screen: 'PickerLine', params: {lineId: line.id}};
      }
      return {picker: true, screen: 'PickerHome', params: undefined};
    }
    return {
      picker: false,
      screen: 'SheetDetail',
      params: {id: data.sheetId},
    };
  }
  // The picker stack holds only PickerHome/PickerLine/Notifications/Settings,
  // so non-sheet kinds fall back to PickerHome there (the body carries the news).
  if (data.kind === 'line_escalated') {
    if (app.isPickerOnly()) {
      return {picker: true, screen: 'PickerHome', params: undefined};
    }
    if (!data.issueId) return null;
    return {
      picker: false,
      screen: 'Inbox',
      params: {issueId: data.issueId},
    };
  }
  if (data.kind === 'line_backlogged') {
    if (app.isPickerOnly()) {
      return {picker: true, screen: 'PickerHome', params: undefined};
    }
    return {picker: false, screen: 'Backlog', params: undefined};
  }
  if (data.kind === 'backlog_received') {
    if (app.isPickerOnly()) {
      return {picker: true, screen: 'PickerHome', params: undefined};
    }
    return {picker: false, screen: 'Backlog', params: undefined};
  }
  if (data.kind === 'backlog_reissued') {
    if (app.isPickerOnly()) {
      return {picker: true, screen: 'PickerHome', params: undefined};
    }
    if (!data.sheetId) return null;
    return {
      picker: false,
      screen: 'SheetDetail',
      params: {id: data.sheetId},
    };
  }
  if (data.kind === 'catalog_request') {
    if (app.isPickerOnly()) {
      return {picker: true, screen: 'PickerHome', params: undefined};
    }
    if (!data.requestId) return null;
    return {
      picker: false,
      screen: 'Inbox',
      params: {requestId: data.requestId},
    };
  }
  if (data.kind === 'catalog_approved' || data.kind === 'catalog_rejected') {
    if (app.isPickerOnly()) {
      return {picker: true, screen: 'PickerHome', params: undefined};
    }
    const request = data.requestId
      ? (app.requests.find(r => r.id === data.requestId) ?? null)
      : null;
    const sku = request
      ? ((request.createdSkuId &&
          app.skus.find(s => s.id === request.createdSkuId)) ||
        app.skuByBar(request.barcode) ||
        null)
      : null;
    if (sku) {
      return {
        picker: false,
        screen: 'Sku',
        params: {code: sku.code},
      };
    }
    // Catalog is a Stock sub-tab now, so the target is the Stock tab root.
    return {picker: false, screen: 'Stock', params: undefined};
  }
  if (data.kind === 'rack_request') {
    if (app.isPickerOnly()) {
      return {picker: true, screen: 'PickerHome', params: undefined};
    }
    return {
      picker: false,
      screen: 'Inbox',
      params: {rackRequestId: data.rackRequestId, tab: 'racks'},
    };
  }
  if (data.kind === 'rack_request_approved' || data.kind === 'rack_request_rejected') {
    if (app.isPickerOnly()) {
      return {picker: true, screen: 'PickerHome', params: undefined};
    }
    // A one-time link belongs to the sheet it was approved for, so the
    // requester lands back in Stock In on that sheet; a permanent link is
    // a catalog fact, so the item is the destination.
    const request = data.rackRequestId
      ? (app.rackRequests.find(r => r.id === data.rackRequestId) ?? null)
      : null;
    if (request?.sheetId) {
      return {
        picker: false,
        screen: 'StockIn',
        params: {sheetId: request.sheetId},
      };
    }
    const sku = request
      ? (app.skus.find(s => s.id === request.skuId) ?? null)
      : null;
    if (sku) {
      return {
        picker: false,
        screen: 'Sku',
        params: {code: sku.code},
      };
    }
    return {picker: false, screen: 'Stock', params: undefined};
  }
  return null;
};

/**
 * THE SAME TARGET, AS A PLAN.
 *
 * `PendingRouteGate` performs a target itself, because it runs before any
 * screen is mounted and has a bare navigation object. The actionable in-app
 * toast (`5 — In-app toast`) is the other consumer, and unlike the gate it has
 * no navigation object at all — only a tap handler. So it asks for the *plan*
 * the navigation object would have executed, and `GlobalOverlays` runs it with
 * the same resolver `useGo` uses.
 */
export const planForPushTarget = (
  app: Pick<
    AppStore,
    | 'isPickerOnly'
    | 'sheetById'
    | 'meId'
    | 'requests'
    | 'skus'
    | 'skuByBar'
    | 'rackRequests'
  >,
  data: PushData,
): GoPlan | null => {
  const target = routeForPush(app, data);
  if (!target) return null;
  if (target.picker) {
    return target.screen === 'PickerLine'
      ? planGo('PickerLine', target.params)
      : planGo('PickerHome');
  }
  return target.params === undefined
    ? planGo(target.screen)
    : planGo(target.screen, target.params);
};
