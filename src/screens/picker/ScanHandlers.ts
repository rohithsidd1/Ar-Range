import {stripToken} from './shared';
import type {SheetLine} from '../../store/types';
import {error as hapticError, success as hapticSuccess} from '../../platform/haptics';

export type ScanHandlerDeps = {
  checkingItem: boolean;
  lineToken: string;
  line: SheetLine;
  racks: Array<{qrToken: string; code: string}>;
  say: (t: string) => void;
  tr: (key: string) => string;
  /** Wrong-rack card state: the scanned code, or '' when it is unknown. */
  setRackBanner: (b: {scanned: string} | null) => void;
  setConfirmError: (s: string | null) => void;
  setScannedToken: (s: string | null) => void;
  setStep: (n: 1 | 2 | 3) => void;
  setItemOk: (b: boolean | null) => void;
  setItemBarcode: (s: string | null) => void;
  setCheckingItem: (b: boolean) => void;
};

// The two scan callbacks for PickerLineScreen. A rack scan unlocks the line
// only when the payload is `INW-RACK:<token>` matching the line's rack;
// anything else raises the wrong-rack card naming both racks.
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
    if (token === d.lineToken && d.lineToken) {
      hapticSuccess();
      d.setRackBanner(null);
      d.setConfirmError(null);
      d.setScannedToken(token);
      d.setStep(2);
      return;
    }
    hapticError();
    d.setScannedToken(null);
    const other = d.racks.find(r => r.qrToken === token);
    d.setRackBanner({scanned: other ? other.code : ''});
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
        d.setItemBarcode(code);
      }
      d.setCheckingItem(false);
      return;
    }
    d.say(d.tr('scanRackFirst'));
  };
  return {handleRackToken, handleCode};
};
