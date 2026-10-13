import {stripToken} from './shared';
import type {SheetLine} from '../../store/types';
import {error as hapticError, success as hapticSuccess} from '../../platform/haptics';

export type ScanStep = 1 | 2 | 3 | 4;

export type ScanHandlerDeps = {
  lineToken: string;
  line: SheetLine;
  racks: Array<{qrToken: string; code: string}>;
  say: (t: string) => void;
  tr: (key: string) => string;
  /** Wrong-rack card state: the scanned code, or '' when it is unknown. */
  setRackBanner: (b: {scanned: string} | null) => void;
  setConfirmError: (s: string | null) => void;
  setOpenToken: (s: string | null) => void;
  setCloseToken: (s: string | null) => void;
  setStep: (n: ScanStep) => void;
  setItemOk: (b: boolean | null) => void;
  setItemBarcode: (s: string | null) => void;
};

// The sandwich scans for PickerLineScreen:
//   step 1: OPEN rack  — `INW-RACK:<token>` must be this line's rack;
//   step 2: ITEM       — barcode must be this line's barcode, no bypass;
//   step 4: CLOSE rack — must be the SAME token as the open scan.
// Anything else raises the wrong-rack / wrong-item card naming both sides.
// Stray scans off-step never advance state: a rack during count is a nudge,
// never a close; proofs only land on their own step.
export const makeScanHandlers = (d: ScanHandlerDeps) => {
  const wrongRack = (token: string) => {
    hapticError();
    d.setCloseToken(null);
    const other = d.racks.find(r => r.qrToken === token);
    d.setRackBanner({scanned: other ? other.code : ''});
  };

  const handleOpenRackToken = (payload: string) => {
    const token = stripToken(payload);
    if (!token) {
      return;
    }
    if (token === d.lineToken && d.lineToken) {
      hapticSuccess();
      d.setRackBanner(null);
      d.setConfirmError(null);
      d.setOpenToken(token);
      d.setCloseToken(null);
      d.setStep(2);
      return;
    }
    wrongRack(token);
  };

  const handleItemCode = (code: string) => {
    if (code === d.line.barcode) {
      hapticSuccess();
      d.setItemOk(true);
      d.setItemBarcode(code);
      d.setConfirmError(null);
      d.setStep(3);
      return;
    }
    hapticError();
    d.setItemOk(false);
    d.setItemBarcode(code);
  };

  const handleCloseRackToken = (payload: string, openToken: string | null) => {
    const token = stripToken(payload);
    if (!token) {
      return;
    }
    if (openToken && token === openToken) {
      hapticSuccess();
      d.setRackBanner(null);
      d.setConfirmError(null);
      d.setCloseToken(token);
      return;
    }
    wrongRack(token);
  };

  // Stray rack label on the item/count/fill steps: never a proof, just words.
  const handleStrayRackToken = (payload: string, step: ScanStep) => {
    const token = stripToken(payload);
    if (!token) {
      return;
    }
    if (step === 2) {
      d.say(d.tr('scanItemNotRack'));
      return;
    }
    d.say(d.tr('finishCountFirst'));
  };

  // Stray item barcode after gate 2: re-verify silently, never regress.
  const handleStrayItemCode = (code: string) => {
    if (code === d.line.barcode) {
      d.setItemOk(true);
      d.setItemBarcode(code);
    } else {
      hapticError();
      d.setItemOk(false);
      d.setItemBarcode(code);
      d.setStep(2);
    }
  };

  return {
    handleOpenRackToken,
    handleItemCode,
    handleCloseRackToken,
    handleStrayRackToken,
    handleStrayItemCode,
  };
};
