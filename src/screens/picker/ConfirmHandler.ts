import {isAlreadyDone} from '../../lib/idempotent';
import type {SheetLine} from '../../store/types';
import {error as hapticError, success as hapticSuccess} from '../../platform/haptics';
import {confirm} from '../../platform/confirm';

export type ConfirmDeps = {
  busy: boolean;
  count: number | null;
  line: SheetLine;
  expectedToken: string;
  fill: number;
  isOut: boolean;
  itemBarcode: string | null;
  confirmLine: (a: {
    line: string;
    rackToken: string;
    countedQty: number;
    fillLevel: number;
    itemBarcode: string | null;
  }) => Promise<string | null>;
  refreshSheets: () => void;
  say: (t: string) => void;
  tr: (key: string) => string;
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
  const effect = d.isOut
    ? d.tr('confirmTakeFmt').replace('{count}', String(d.count))
    : d.tr('confirmPutFmt').replace('{count}', String(d.count)).replace('{rack}', d.line.rackCode);
  const ok = await confirm({title: effect, ok: d.tr('confirm')});
  if (!ok) {
    return;
  }
  d.setBusy(true);
  d.setConfirmError(null);
  const err = await d.confirmLine({
    line: d.line.id,
    rackToken: d.expectedToken,
    countedQty: d.count,
    fillLevel: d.fill,
    itemBarcode: d.itemBarcode,
  });
  d.setBusy(false);
  if (!err) {
    hapticSuccess();
    d.say(`${d.count} on ${d.line.rackCode} ✓`);
    d.markDone();
    d.goBack();
    return;
  }
  if (isAlreadyDone(err)) {
    hapticSuccess();
    void d.refreshSheets();
    d.say(d.tr('alreadyRecorded'));
    d.onAlready();
    return;
  }
  hapticError();
  if (/wrong rack/i.test(err)) {
    d.setConfirmError(err);
    d.setStep(1);
  } else if (/count mismatch/i.test(err)) {
    d.setConfirmError(err);
    d.setStep(2);
  } else {
    d.setConfirmError(err);
  }
};
