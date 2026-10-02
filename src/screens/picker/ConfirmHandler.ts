import {isAlreadyDone} from '../../lib/idempotent';
import type {SheetLine} from '../../store/types';
import {error as hapticError, success as hapticSuccess} from '../../platform';

export type ConfirmDeps = {
  busy: boolean;
  count: number | null;
  line: SheetLine;
  expectedToken: string;
  fill: number;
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
  setVerified: (b: boolean) => void;
  setStep: (n: 1 | 2 | 3) => void;
  markDone: () => void;
  goBack: () => void;
};

// Pure move of the confirm callback from PickerLineScreen.
export const makeDoConfirm = (d: ConfirmDeps) => async () => {
  if (d.busy || d.count == null) {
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
    d.markDone();
    d.goBack();
    return;
  }
  hapticError();
  if (/wrong rack/i.test(err)) {
    d.setConfirmError(err);
    d.setVerified(false);
    d.setStep(1);
  } else if (/count mismatch/i.test(err)) {
    d.setConfirmError(err);
    d.setStep(2);
  } else {
    d.setConfirmError(err);
  }
};
