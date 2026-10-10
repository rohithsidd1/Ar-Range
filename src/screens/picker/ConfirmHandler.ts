import {isAlreadyDone} from '../../lib/idempotent';
import type {ActionResult, SheetLine} from '../../store/types';
import {error as hapticError, success as hapticSuccess} from '../../platform/haptics';
import {confirm} from '../../platform/confirm';

export type ConfirmDeps = {
  busy: boolean;
  count: number | null;
  line: SheetLine;
  scannedToken: string | null;
  fill: number;
  isOut: boolean;
  itemBarcode: string | null;
  confirmLine: (a: {
    line: string;
    rackToken: string;
    countedQty: number;
    fillLevel: number;
    itemBarcode: string | null;
  }) => Promise<ActionResult>;
  refreshSheets: () => void;
  say: (t: string) => void;
   tr: (key: string, params?: Record<string, string | number>) => string;
  setBusy: (b: boolean) => void;
  setConfirmError: (s: string | null) => void;
  setStep: (n: 1 | 2 | 3) => void;
  markDone: () => void;
  goBack: () => void;
  onAlready: () => void;
};

// CONFIRM states the effect in a native dialog, then saves. Success is
// haptics.success + toast; "Line already done" becomes the Already-recorded
// notice and stays on the screen (the frame shows it above the confirm pill).
export const makeDoConfirm = (d: ConfirmDeps) => async () => {
  if (d.busy || d.count == null) {
    return;
  }
  if (d.scannedToken == null) {
    d.say(d.tr('scanRackFirst'));
    d.setStep(1);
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
    rackToken: d.scannedToken,
    countedQty: d.count,
    fillLevel: d.fill,
    itemBarcode: d.itemBarcode,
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
  } else if (result.code === 'COUNT_MISMATCH') {
    d.setConfirmError(result.error);
    d.setStep(2);
  } else {
    d.setConfirmError(result.error);
  }
};
