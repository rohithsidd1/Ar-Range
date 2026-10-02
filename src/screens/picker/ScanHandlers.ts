import {stripToken} from './shared';
import type {SheetLine} from '../../store/types';
import {error as hapticError, success as hapticSuccess} from '../../platform';

export type ScanHandlerDeps = {
  checkingItem: boolean;
  expectedToken: string;
  line: SheetLine;
  racks: Array<{qrToken: string; code: string}>;
  say: (t: string) => void;
  tr: (key: string) => string;
  setRackBanner: (b: {title: string; body: string} | null) => void;
  setConfirmError: (s: string | null) => void;
  setVerified: (b: boolean) => void;
  setRackFlash: (b: boolean) => void;
  setStep: (n: 1 | 2 | 3) => void;
  setItemOk: (b: boolean | null) => void;
  setItemBarcode: (s: string | null) => void;
  setCheckingItem: (b: boolean) => void;
  flashTimer: React.MutableRefObject<ReturnType<typeof setTimeout> | null>;
};

// Pure move of the two scan callbacks from PickerLineScreen.
export const makeScanHandlers = (d: ScanHandlerDeps) => {
  const handleRackToken = (payload: string) => {
    const token = stripToken(payload);
    if (d.checkingItem) {
      d.say(d.tr('scanItemNotRack'));
      return;
    }
    if (!token) {
      return;
    }
    if (token === d.expectedToken && d.expectedToken) {
      hapticSuccess();
      d.setRackBanner(null);
      d.setConfirmError(null);
      d.setVerified(true);
      d.setRackFlash(true);
      if (d.flashTimer.current) {
        clearTimeout(d.flashTimer.current);
      }
      d.flashTimer.current = setTimeout(() => d.setRackFlash(false), 800);
      d.setStep(2);
      return;
    }
    hapticError();
    const other = d.racks.find(r => r.qrToken === token);
    if (other) {
      d.setRackBanner({
        title: d.tr('wrongRack'),
        body: `This is ${other.code}. Go to ${d.line.rackCode}.`,
      });
    } else {
      d.setRackBanner({
        title: d.tr('wrongRack'),
        body: 'That label is not from this godown.',
      });
    }
  };
  const handleCode = (code: string) => {
    if (d.checkingItem) {
      if (code === d.line.barcode) {
        hapticSuccess();
        d.setItemOk(true);
        d.setItemBarcode(code);
      } else {
        hapticError();
        d.setItemOk(false);
      }
      d.setCheckingItem(false);
      return;
    }
    d.say(d.tr('scanRackFirst'));
  };
  return {handleRackToken, handleCode};
};
