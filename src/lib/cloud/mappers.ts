import type {
  AppNotification,
  BacklogItem,
  CatalogRequest,
  PickerStatus,
  RackRequest,
  Sheet,
  SheetIssue,
} from '../../store/types';

export const mergeById = <T extends {id: string | number}>(prev: T[], delta: T[]): {next: T[]; changed: boolean} => {
  if (delta.length === 0) return {next: prev, changed: false};
  const byId = new Map<string | number, T>();
  prev.forEach(r => byId.set(r.id, r));
  delta.forEach(r => byId.set(r.id, r));
  return {next: [...byId.values()], changed: true};
};

export const mergePollDelta = (
  prev: {sheets: Sheet[]; issues: SheetIssue[]; requests: CatalogRequest[]; rackRequests: RackRequest[]; backlog: BacklogItem[]; notifications: AppNotification[]; pickers: PickerStatus[]},
  delta: {sheets: Sheet[]; lines: Sheet['lines']; issues: SheetIssue[]; requests: CatalogRequest[]; rackRequests: RackRequest[]; backlog: BacklogItem[]; notifications: AppNotification[]; pickers: PickerStatus[]},
): {sheets: Sheet[]; issues: SheetIssue[]; requests: CatalogRequest[]; rackRequests: RackRequest[]; backlog: BacklogItem[]; notifications: AppNotification[]; pickers: PickerStatus[]; changed: Record<string, boolean>} => {
  const sheetById = new Map(prev.sheets.map(s => [s.id, s]));
  delta.lines.forEach(line => {
    const sheet = sheetById.get(line.sheetId);
    if (!sheet) return;
    const i = sheet.lines.findIndex(l => l.id === line.id);
    if (i < 0) sheetById.set(sheet.id, {...sheet, lines: [...sheet.lines, line]});
    else {
      const lines = [...sheet.lines];
      lines[i] = line;
      sheetById.set(sheet.id, {...sheet, lines});
    }
  });
  const base = [...sheetById.values()].filter(s => !delta.sheets.some(d => d.id === s.id));
  const s = mergeById(base, delta.sheets);
  const is = mergeById(prev.issues, delta.issues);
  const rq = mergeById(prev.requests, delta.requests);
  const rr = mergeById(prev.rackRequests, delta.rackRequests);
  const bl = mergeById(prev.backlog, delta.backlog);
  const nt = mergeById(prev.notifications, delta.notifications);
  const pk = mergeById(prev.pickers.map(p => ({...p, id: p.userId})), delta.pickers.map(p => ({...p, id: p.userId})));
  return {
    sheets: s.next,
    issues: is.next,
    requests: rq.next,
    rackRequests: rr.next,
    backlog: bl.next,
    notifications: nt.next.map(n => n as unknown as AppNotification),
    pickers: pk.next.map(p => ({userId: p.userId, name: p.name, activeSheetId: p.activeSheetId, activeSheetNumber: p.activeSheetNumber})),
    changed: {sheets: s.changed || delta.lines.length > 0, issues: is.changed, requests: rq.changed, rackRequests: rr.changed, backlog: bl.changed, notifications: nt.changed, pickers: pk.changed},
  };
};
