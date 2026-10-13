import {confirm, success as hapticSuccess} from '../../platform';
import type {Sheet} from '../../store/types';
import {sharedTr} from '../../i18n/langStore';
import {canFinish, type PendingFirst, type StockApp} from './shared';

/**
 * The writes the two stock screens make, each one a named function rather
 * than a branch inside the screen.
 *
 * Every one of them is the call the pre-`20/21` screens made, in the same
 * order and with the same refusals: the store first, the haptic second, the
 * spoken summary third, and the sheet's editor closed last. What changed is
 * only that the copy arrives as a parameter, so the words live in `strings`.
 */

/** `Remove` on a line — the platform confirm, then the store call. */
export const confirmRemoveLine = async (
  appRef: React.MutableRefObject<StockApp>,
  setRemovingId: (id: string | null) => void,
  flashBanner: (t: string, x: string) => void,
  copy: {
    title: string;
    body: string;
    ok: string;
    cancel: string;
    notRemoved: string;
  },
  lineId: string,
) => {
  setRemovingId(lineId);
  const ok = await confirm({
    title: copy.title,
    body: copy.body,
    ok: copy.ok,
    cancel: copy.cancel,
    destructive: true,
  });
  if (!ok) {
    setRemovingId(null);
    return;
  }
  const err = await appRef.current.removeSheetLine({line: lineId});
  setRemovingId(null);
  if (err) {
    flashBanner(copy.notRemoved, err);
  }
};

/**
 * `Done` — open the sheet and hand it on. Refused on an empty sheet and on a
 * second press while the first is still in flight.
 */
export const finishDoneSheet = async (
  appRef: React.MutableRefObject<StockApp>,
  sheet: Sheet | undefined,
  doneBusy: boolean,
  setDoneBusy: (b: boolean) => void,
  flashBanner: (t: string, x: string) => void,
  onOpened: () => void,
  copy: {notOpened: string; isOpen: string},
) => {
  if (!sheet || doneBusy || !canFinish(sheet)) {
    return;
  }
  setDoneBusy(true);
  const err = await appRef.current.openSheet({sheet: sheet.id});
  setDoneBusy(false);
  if (err) {
    flashBanner(copy.notOpened, err);
    return;
  }
  appRef.current.say(copy.isOpen);
  onOpened();
};

export const finishInLine = async (
  appRef: React.MutableRefObject<StockApp>,
  setEditorBusy: (b: boolean) => void,
  flashBanner: (t: string, x: string) => void,
  closeEditor: () => void,
  targetId: string,
  targetNumber: string,
  p: PendingFirst,
  copy: {
    notAdded: string;
    added: (u: number, n: string, r: string, s: string) => string;
  },
) => {
  const err =
    p.parcelId && p.parcelExpected
      ? await appRef.current.addParcelLine({
          sheet: targetId,
          sku: p.skuId,
          rack: p.rackId,
          qtyUnits: p.qtyUnits,
          packMode: p.packMode,
          packQty: p.packQty,
          boxCount: p.boxCount,
          parcelId: p.parcelId,
          parcelExpected: p.parcelExpected,
        })
      : await appRef.current.addSheetLine({
    sheet: targetId,
    sku: p.skuId,
    rack: p.rackId,
    qtyUnits: p.qtyUnits,
    packMode: p.packMode,
    packQty: p.packQty,
    boxCount: p.boxCount,
  });
  setEditorBusy(false);
  if (err) {
    flashBanner(copy.notAdded, err);
    return;
  }
  appRef.current.setLastUsedRack(p.rackCode);
  hapticSuccess();
  appRef.current.say(
    p.beforeQty > 0
       ? `${copy.added(
          p.qtyUnits,
          p.skuName,
          p.rackCode,
          targetNumber,
         )}${sharedTr('stockNowOnLineFmt', {n: p.beforeQty + p.qtyUnits})}`
      : copy.added(p.qtyUnits, p.skuName, p.rackCode, targetNumber),
  );
  closeEditor();
};

export const finishOutLine = async (
  appRef: React.MutableRefObject<StockApp>,
  setEditorBusy: (b: boolean) => void,
  flashBanner: (t: string, x: string) => void,
  closeEditor: () => void,
  targetId: string,
  targetNumber: string,
  p: PendingFirst,
  copy: {
    notAdded: string;
    reserved: (u: number, n: string, r: string, s: string) => string;
  },
) => {
  const err = await appRef.current.addSheetLine({
    sheet: targetId,
    sku: p.skuId,
    rack: p.rackId,
    qtyUnits: p.qtyUnits,
    packMode: p.packMode,
    packQty: p.packQty,
    boxCount: p.boxCount,
  });
  setEditorBusy(false);
  if (err) {
    flashBanner(copy.notAdded, err);
    return;
  }
  appRef.current.setLastUsedRack(p.rackCode);
  hapticSuccess();
  appRef.current.say(
    p.beforeQty > 0
      ? `${copy.reserved(
          p.qtyUnits,
          p.skuName,
          p.rackCode,
          targetNumber,
         )}${sharedTr('stockNowOnLineFmt', {n: p.beforeQty + p.qtyUnits})}`
      : copy.reserved(p.qtyUnits, p.skuName, p.rackCode, targetNumber),
  );
  closeEditor();
};
