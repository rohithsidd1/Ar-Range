import type {AppStore} from '../store/types';

export interface PushData {
  kind: string;
  sheetId?: string;
  lineId?: string;
  issueId?: string;
  requestId?: string;
}

export type PushTarget =
  | {screen: 'PickerHome'; params: undefined}
  | {screen: 'PickerLine'; params: {lineId: string}}
  | {screen: 'SheetDetail'; params: {id: string}}
  | {screen: 'Inbox'; params: {issueId: string} | {requestId: string}}
  | {screen: 'Sku'; params: {code: string}}
  | {screen: 'Catalog'; params: undefined};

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
        return {screen: 'PickerLine', params: {lineId: line.id}};
      }
      return {screen: 'PickerHome', params: undefined};
    }
    return {screen: 'SheetDetail', params: {id: data.sheetId}};
  }
  // The picker stack holds only PickerHome/PickerLine/Notifications/Settings,
  // so non-sheet kinds fall back to PickerHome there (the body carries the news).
  if (data.kind === 'line_escalated') {
    if (app.isPickerOnly()) return {screen: 'PickerHome', params: undefined};
    if (!data.issueId) return null;
    return {screen: 'Inbox', params: {issueId: data.issueId}};
  }
  if (data.kind === 'catalog_request') {
    if (app.isPickerOnly()) return {screen: 'PickerHome', params: undefined};
    if (!data.requestId) return null;
    return {screen: 'Inbox', params: {requestId: data.requestId}};
  }
  if (data.kind === 'catalog_approved' || data.kind === 'catalog_rejected') {
    if (app.isPickerOnly()) return {screen: 'PickerHome', params: undefined};
    const request = data.requestId
      ? (app.requests.find(r => r.id === data.requestId) ?? null)
      : null;
    const sku = request
      ? ((request.createdSkuId &&
          app.skus.find(s => s.id === request.createdSkuId)) ||
        app.skuByBar(request.barcode) ||
        null)
      : null;
    if (sku) return {screen: 'Sku', params: {code: sku.code}};
    return {screen: 'Catalog', params: undefined};
  }
  return null;
};
