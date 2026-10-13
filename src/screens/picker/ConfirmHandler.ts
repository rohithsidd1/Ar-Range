import {isAlreadyDone} from '../../lib/idempotent';
import type {ActionResult, SheetLine} from '../../store/types';
import {error as hapticError, success as hapticSuccess} from '../../platform/haptics';
import {confirm} from '../../platform/confirm';
import type {ScanStep} from './ScanHandlers';

export type ConfirmDeps = {
  busy: boolean;
  count: number | null;
  line: SheetLine;
  openToken: string | null;
  closeToken: string | null;
  fill: number;
  isOut: boolean;
  itemBarcode: string | null;
  confirmLine: (a: {
    line: string;
    rackToken: string;
    countedQty: number;
    fillLevel: number;
    itemBarcode?: string | null;
    closeToken?: string | null;
  }) => Promise<ActionResult>;
  refreshSheets: () => void;
  say: (t: string) => void;
   tr: (key: string, params?: Record<string, string | number>) => string;
  setBusy: (b: boolean) => void;
  setConfirmError: (s: string | null) => void;
  setStep: (n: ScanStep) => void;
  markDone: () => void;
  goBack: () => void;
  onAlready: () => void;
};

// CONFIRM states the effect in a native dialog, then saves. It is reachable
// only after all four sandwich proofs (open rack, item, count, close rack):
// any missing proof speaks its step and walks back there instead of writing.
// Success is haptics.success + toast; "Line already done" becomes the
// Already-recorded notice and stays on the screen.
export const makeDoConfirm = (d: ConfirmDeps) => async () => {
  if (d.busy || d.count == null) {
    return;
  }
  // Fail closed, nearest missing proof first — the server would refuse these
  // same writes (WRONG_RACK / ITEM_REQUIRED / CLOSE_RACK_REQUIRED), so the
  // walk-back mirrors the RPC gate order exactly.
  if (d.openToken == null) {
    d.say(d.tr('scanRackFirst'));
    d.setStep(1);
    return;
  }
  if (d.itemBarcode == null) {
    d.say(d.tr('scanItemMandatory'));
    d.setStep(2);
    return;
  }
  if (d.closeToken == null) {
    d.say(d.tr('scanCloseRack'));
    d.setStep(4);
    return;
  }
  const effect = d.isOut
     ? d.tr('confirmTakeFmt', {count: d.count})
     : d.tr('confirmPutFmt', {count: d.count, rack: d.line.rackCode});
  const ok = await confirm({title: effect, ok: d.tr('confirm')});
  if (!ok) {
    return;
  }
  d.setBusy(true);
  d.setConfirmError(null);
  const result = await d.confirmLine({
    line: d.line.id,
    rackToken: d.openToken,
    countedQty: d.count,
    fillLevel: d.fill,
    itemBarcode: d.itemBarcode,
    closeToken: d.closeToken,
  });
  d.setBusy(false);
  if (!result.error) {
    hapticSuccess();
     d.say(d.tr('confirmedFmt', {count: d.count, rack: d.line.rackCode}));
    d.markDone();
    d.goBack();
    return;
  }
  if (isAlreadyDone(result)) {
    hapticSuccess();
    void d.refreshSheets();
    d.say(d.tr('alreadyRecorded'));
    d.onAlready();
    return;
  }
  hapticError();
  if (result.code === 'WRONG_RACK') {
    d.setConfirmError(result.error);
    d.setStep(1);
  } else if (result.code === 'ITEM_REQUIRED' || result.code === 'WRONG_ITEM') {
    d.setConfirmError(result.error);
    d.setStep(2);
  } else if (result.code === 'COUNT_MISMATCH') {
    d.setConfirmError(result.error);
    d.setStep(3);
  } else if (result.code === 'CLOSE_RACK_REQUIRED' || result.code === 'CLOSE_RACK_MISMATCH') {
    d.setConfirmError(result.error);
    d.setStep(4);
  } else {
    d.setConfirmError(result.error);
  }
};
