import type {Sheet} from '../../store/types';
import type {RackCell} from './RackPickerPanel';
import {FILL_WORDS} from './shared';

/** The gauge word for a fill level — shared by every surface that draws one. */
export const wordFor = (level: number): string =>
  FILL_WORDS[Math.max(0, Math.min(4, level))] as string;

/**
 * The racks holding an item, in the order the tiles read best: most available
 * first, because a manager taking stock wants the rack that can give.
 */
export type QtyReader = {
  racksHolding: (skuCode: string) => Array<{id: string; code: string; fillLevel: number}>;
  qty: (rack: string, skuCode: string) => {
    onHand: number;
    available: number;
    reserved: number;
    incoming: number;
  };
};

/** `21 — Rack tiles`: one tile per rack that holds the item. */
export const rackCells = (
  app: QtyReader,
  sheets: Sheet[],
  skuCode: string,
): RackCell[] =>
  app.racksHolding(skuCode).map(r => {
    const cell = app.qty(r.code, skuCode);
    return {
      code: r.code,
      level: r.fillLevel as 0 | 1 | 2 | 3 | 4,
      word: wordFor(r.fillLevel),
      onHand: cell.onHand,
      available: cell.available,
      reserved: cell.reserved,
      incoming: cell.incoming,
      reservedOn: reservingOn(sheets, skuCode, r.id),
    };
  });

/** The outward sheets holding a pending reservation for this item. */
export const reservingSheets = (sheets: Sheet[], skuCode: string): string[] => [
  ...new Set(
    sheets
      .filter(
        s =>
          s.type === 'out' &&
          s.lines.some(l => l.skuCode === skuCode && l.status === 'pending'),
      )
      .map(s => s.number)
      .sort(),
  ),
];

/**
 * `Reserved on OUT-0016` — the sheet that is holding this rack's units. The
 * first by number is enough: a rack can be reserved by more than one, and
 * naming them all would not fit the tile the frames draw.
 */
const reservingOn = (
  sheets: Sheet[],
  skuCode: string,
  rackId: string,
): string | null => {
  const hit = sheets.find(
    s =>
      s.type === 'out' &&
      s.lines.some(
        l => l.skuCode === skuCode && l.rackId === rackId && l.status === 'pending',
      ),
  );
  return hit ? hit.number : null;
};
