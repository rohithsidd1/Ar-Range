import {planGo, type GoPlan} from '../navigation/go';
import {TAB_FOR, type TabName} from '../navigation/types';
import type {AppStore} from '../store/types';

export interface PushData {
  kind: string;
  sheetId?: string;
  lineId?: string;
  issueId?: string;
  requestId?: string;
}

/**
 * Where a push lands.
 *
 * Picker targets stay a bare screen name: the picker has one stack and no
 * tabs. Staff targets carry the **tab** as well, because a bare screen name is
 * ambiguous across five stacks — `SheetDetail` lives in Home, Sheets and
 * Inbox, and `Sku` in Home, Inbox and Stock. `TAB_FOR` resolves which one.
 */
export type PushTarget =
  | {picker: true; screen: 'PickerHome'; params: undefined}
  | {picker: true; screen: 'PickerLine'; params: {lineId: string}}
  | {
      picker: false;
      tab: TabName;
      screen: 'SheetDetail';
      params: {id: string};
    }
  | {
      picker: false;
      tab: TabName;
      screen: 'Inbox';
      params: {
        issueId?: string;
        requestId?: string;
        tab?: 'problems' | 'requests' | 'desk';
      };
    }
  | {picker: false; tab: TabName; screen: 'Sku'; params: {code: string}}
  | {picker: false; tab: 'StockTab'; screen: 'Stock'; params: undefined};

/** The tab that owns a staff screen; falls back to HomeTab for safety. */
export const tabForScreen = (screen: string): TabName =>
  TAB_FOR[screen] ?? 'HomeTab';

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
 * Staff targets use the nested form `navigate(tab, {screen, params})`, which
 * switches tab and pushes in one step. React Navigation bubbles an unhandled
 * route name to the parent, so this works from a screen nested at any depth.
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
  nav.navigate(target.tab, {
    screen: target.screen,
    params: target.params,
  });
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
      tab: tabForScreen('SheetDetail'),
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
      tab: tabForScreen('Inbox'),
      screen: 'Inbox',
      params: {issueId: data.issueId},
    };
  }
  if (data.kind === 'catalog_request') {
    if (app.isPickerOnly()) {
      return {picker: true, screen: 'PickerHome', params: undefined};
    }
    if (!data.requestId) return null;
    return {
      picker: false,
      tab: tabForScreen('Inbox'),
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
        tab: tabForScreen('Sku'),
        screen: 'Sku',
        params: {code: sku.code},
      };
    }
    // Catalog is a Stock sub-tab now, so the target is the Stock tab root.
    return {picker: false, tab: 'StockTab', screen: 'Stock', params: undefined};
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
 *
 * One resolver for both is the point: a target's tab comes from `TAB_FOR` in
 * both paths, so a screen that moves between stacks cannot leave the toast
 * pointing at a tab that no longer owns it.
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
  return planGo(target.screen, target.params);
};
