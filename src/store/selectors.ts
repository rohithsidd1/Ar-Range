import type {
  CatalogRequest,
  Rack,
  Sheet,
  SheetDerived,
  SheetIssue,
  StockCell,
  StockMap,
  User,
} from './types';

export const ZERO_CELL: StockCell = {
  onHand: 0,
  reserved: 0,
  available: 0,
  incoming: 0,
};

export const qtyCell = (
  stock: StockMap,
  rackCode: string,
  skuCode: string,
): StockCell => stock[rackCode]?.[skuCode] || {...ZERO_CELL};

export const availableOn = (
  stock: StockMap,
  rackCode: string,
  skuCode: string,
): number => qtyCell(stock, rackCode, skuCode).available;

export const racksHolding = (
  racks: Rack[],
  stock: StockMap,
  skuCode: string,
): Rack[] =>
  racks
    .filter(r => (stock[r.code]?.[skuCode]?.onHand || 0) > 0)
    .sort(
      (a, b) =>
        (stock[b.code]?.[skuCode]?.available || 0) -
        (stock[a.code]?.[skuCode]?.available || 0),
    );

export const rackFillColor = (level: number): 'green' | 'orange' | 'red' =>
  level >= 4 ? 'red' : level >= 2 ? 'orange' : 'green';

export const sheetDerived = (sheet: Sheet): SheetDerived => {
  const live = sheet.lines.filter(l => l.status !== 'cancelled');
  return {
    totalLines: live.length,
    doneLines: live.filter(l => l.status === 'done').length,
    remainingLines: live.filter(
      l => l.status === 'pending' || l.status === 'escalated',
    ).length,
    totalUnits: live.reduce((n, l) => n + l.qtyUnits, 0),
    firstRackCode:
      [...live].sort((a, b) => a.position - b.position)[0]?.rackCode || '',
  };
};

const ACTIVE = ['draft', 'open', 'assigned', 'in_progress', 'picked'];

export const activeSheets = (sheets: Sheet[]): Sheet[] =>
  sheets.filter(s => ACTIVE.includes(s.status));

export const recentSheets = (sheets: Sheet[]): Sheet[] =>
  sheets.filter(s => s.status === 'completed' || s.status === 'cancelled');

export const myDrafts = (sheets: Sheet[], meId: string | null): Sheet[] =>
  sheets.filter(s => s.status === 'draft' && s.createdBy === meId);

export const myActiveSheet = (
  sheets: Sheet[],
  meId: string | null,
): Sheet | null =>
  sheets.find(
    s =>
      s.assignedTo === meId &&
      (s.status === 'assigned' || s.status === 'in_progress'),
  ) || null;

export const freePickers = <T extends {activeSheetId: string | null}>(
  pickers: T[],
): T[] => pickers.filter(p => p.activeSheetId == null);

export const openIssues = (issues: SheetIssue[]): SheetIssue[] =>
  issues.filter(i => i.status === 'open');

export const pendingRequests = (
  requests: CatalogRequest[],
): CatalogRequest[] => requests.filter(r => r.status === 'pending');

export const isPickerOnly = (me: User | null): boolean => {
  if (!me) return false;
  if (me.template === 'Picker') return true;
  return !!(
    me.perms.pick_sheet &&
    !me.perms.create_sheet &&
    !me.perms.assign_sheet &&
    !me.perms.manage_users
  );
};

export const incomingUnits = (stock: StockMap): number =>
  Object.values(stock).reduce(
    (n, row) =>
      n + Object.values(row).reduce((a, c) => a + (c?.incoming || 0), 0),
    0,
  );

export const reservedUnits = (stock: StockMap): number =>
  Object.values(stock).reduce(
    (n, row) =>
      n + Object.values(row).reduce((a, c) => a + (c?.reserved || 0), 0),
    0,
  );
