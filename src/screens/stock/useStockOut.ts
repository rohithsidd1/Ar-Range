import React, {useCallback, useEffect, useRef, useState} from 'react';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';

import {isAlreadyDone} from '../../lib/idempotent';
import type {RootStackParamList} from '../../navigation/types';
import {useAppData} from '../../store/AppStore';
import {useStrings} from '../../i18n/useStrings';
import type {Sku} from '../../store/types';
import {success as hapticSuccess} from '../../platform';
import {
  liveLines,
  unitsOf,
  useFlashBanner,
  useOfferDraft,
  useParamSheet,
  type PendingFirst,
  type StockApp,
} from './shared';
import {
  confirmRemoveLine,
  finishDoneSheet,
  finishOutLine,
} from './flows';
import {rackCells, reservingSheets, wordFor} from './selectors';
import {type ScanStep} from '../picker/ScanHandlers';

type Nav = NativeStackNavigationProp<RootStackParamList>;

/**
 * Everything `StockOutScreen` does, with no rendering in it. The differences
 * from `useStockIn` are the ones the frames force: an identified item opens
 * the rack tiles instead of a line editor, the write is a reservation capped
 * by what the rack holds, and closing a draft that still holds units asks
 * before releasing them.
 */
export const useStockOut = (
  navigation: Nav,
  paramSheetId: string | undefined,
  paramSku: string | undefined,
  paramRack: string | undefined,
) => {
  const t = useStrings();
  const app = useAppData() as StockApp;
  const appRef = useRef(app);
  appRef.current = app;

  const [sheetId, setSheetId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [assignBusy, setAssignBusy] = useState(false);
  const [units, setUnits] = useState(1);
  const [boxes, setBoxes] = useState(1);
  /**
   * Units in one box, for THIS line — the catalog's pack size on open, and the
   * user's to change while the sheet is up. State, not a read of `sku.pack`,
   * because it is written: the line carries the pack it was reserved with, so a
   * sheet that said 12 units a box must not collapse into the catalog's 10.
   */
  const [packQty, setPackQty] = useState(1);
  const [picker, setPicker] = useState<string | null>(null);
  /** The item the rack tiles are showing — `21 — Rack tiles`. */
  const [identified, setIdentified] = useState<Sku | null>(null);
  /** The rack the line editor is reserving from — `21 — Line editor`. */
  const [editor, setEditor] = useState<{sku: Sku; rack: string} | null>(null);
  const [neverReceived, setNeverReceived] = useState<string | null>(null);
  const [closing, setClosing] = useState(false);
  const [counterMode, setCounterMode] = useState(false);
  const [counterSku, setCounterSku] = useState<Sku | null>(null);
  const [counterBusy, setCounterBusy] = useState(false);
  const [handoverBusy, setHandoverBusy] = useState(false);
  const identifiedRef = useRef(identified);
  identifiedRef.current = identified;
  const editorRef = useRef(editor);
  editorRef.current = editor;
  const openedFromParam = useRef(false);

  const sheet = sheetId ? app.sheetById(sheetId) : undefined;
  const lines = liveLines(sheet);
  const lineUnits = unitsOf(sheet?.lines || []);
  const pack = editor ? (packQty >= 1 ? packQty : 1) : 1;
  const total = app.countMode === 'box' ? boxes * pack : units;
  const assigning = !!sheet && sheet.status !== 'draft';

  const [offer, clearOffer] = useOfferDraft(
    'out',
    paramSheetId,
    sheetId,
    appRef,
    app.sheets,
  );
  const flashBanner = useFlashBanner(appRef);
   useParamSheet('out', paramSheetId, setSheetId, navigation, appRef, app.sheets, t('stockNotOutSheet'));

  const accept = useCallback(
    (code: string) => {
      if (identifiedRef.current || editorRef.current) {return;}
      const sku = appRef.current.skuByBar(code);
      if (sku) {
        setIdentified(sku);
        return;
      }
      setNeverReceived(code);
    },
    [appRef],
  );

  // `StockOut` can be entered with an item already in hand, from Find or from
  // a notification. Opened once, so a re-render cannot re-identify it.
  useEffect(() => {
    if (openedFromParam.current || !paramSku) {return;}
    const sku = appRef.current.skuByBar(paramSku);
    if (!sku) {return;}
    openedFromParam.current = true;
    setIdentified(sku);
  }, [appRef, paramSku]);

  const finishAddLine = useCallback(
    async (targetId: string, targetNumber: string, p: PendingFirst) => {
      await finishOutLine(
        appRef,
        setBusy,
        flashBanner,
        () => setEditor(null),
        targetId,
        targetNumber,
        p,
         {notAdded: t('stockNotAdded'), reserved: (u, n, r, number) => t('stockReservedSpokenFmt', {units: u, name: n, rack: r, number})},
      );
    },
     [appRef, flashBanner, t],
  );
  const addLine = async () => {
    if (!editor || busy) {return;}
    const a = appRef.current;
    const rack = a.racks.find(r => r.code === editor.rack);
    if (!rack) {return;}
    const sku = editor.sku;
    // The cap is the rack's available, read at the moment of the write, so a
    // reservation that raced another sheet is refused rather than oversold.
    const available = a.qty(rack.code, sku.code).available;
    const packMode = app.countMode === 'box';
    const packQty = packMode ? pack : sku.pack;
    if (total < 1 || total > available) {return;}
    const current = sheetId ? a.sheetById(sheetId) : undefined;
    const existing = current
      ? liveLines(current).find(
          l =>
            l.skuId === sku.id &&
            l.rackId === rack.id &&
            l.packMode === packMode &&
            l.packQty === packQty,
        )
      : undefined;
    const args: PendingFirst = {
      skuId: sku.id,
      skuName: sku.name,
      rackId: rack.id,
      rackCode: rack.code,
      qtyUnits: total,
      packMode,
      packQty,
      boxCount: packMode ? boxes : null,
      beforeQty: existing?.qtyUnits || 0,
    };
    setBusy(true);
    if (current) {
      await finishAddLine(current.id, current.number, args);
      return;
    }
    const created = await a.createSheet({type: 'out'});
    if ('error' in created) {
      setBusy(false);
       flashBanner(t('stockNotCreated'), created.error);
      return;
    }
    setSheetId(created.id);
    await finishAddLine(created.id, created.number, args);
  };

  const removeLine = (lineId: string, name: string) => {
    void confirmRemoveLine(appRef, () => undefined, flashBanner, {
       title: t('stockRemoveTitle'),
       body: t('stockRemoveLineFmt', {name}),
       ok: t('stockRemove'),
       cancel: t('cancel'),
       notRemoved: t('stockNotRemoved'),
    }, lineId);
  };

  const finish = async () => {
    await finishDoneSheet(
      appRef,
      sheet,
      busy,
      setBusy,
      flashBanner,
      // The assign state is inline, as in Stock In: opening stops here and
      // only an assignment (or an explicit leave) moves on.
      () => setPicker(app.freePickers()[0]?.userId ?? null),
       {notOpened: t('stockNotOpened'), isOpen: t('stockIsOpenFmt', {number: sheet?.number ?? ''})},
    );
  };

  const assign = async () => {
    if (!sheet || !picker || assignBusy) {return;}
    setAssignBusy(true);
    const result = await app.assignSheetResult({sheet: sheet.id, picker});
    setAssignBusy(false);
    const name = app.users.find(u => u.id === picker)?.name ?? null;
    if (result.error && !isAlreadyDone(result, name)) {
       flashBanner(t('stockNotOpened'), result.error);
      return;
    }
    hapticSuccess();
    navigation.replace('SheetDetail', {id: sheet.id});
  };

  /** `21 — Close draft`: keep it, or release what it still holds. */
  const close = () => {
    if (!sheet) {
      navigation.goBack();
      return;
    }
    if (!sheet.lines.some(l => l.status === 'pending')) {
      void cancelAndLeave();
      return;
    }
    setClosing(true);
  };

  const cancelAndLeave = async () => {
    const target = sheet;
    setClosing(false);
    if (!target) {
      navigation.goBack();
      return;
    }
    const err = await appRef.current.cancelSheet({
      sheet: target.id,
       reason: t('stockDraftCancelled'),
    });
    if (err) {
       flashBanner(t('stockNotCancelled'), err);
      return;
    }
    navigation.goBack();
  };

  const keepDraft = () => {
    setClosing(false);
     if (sheet) {appRef.current.say(t('stockDraftKeptFmt', {number: sheet.number}));}
    navigation.goBack();
  };

  /** Counter: reserve & self-assign in one chain, then land on PickerLine step 1. */
  const reserveAndTakeOver = async (sku: Sku, rackCode: string) => {
    if (counterBusy) {return;}
    setCounterBusy(true);
    const a = appRef.current;
    const rack = a.racks.find(r => r.code === rackCode);
    if (!rack) {setCounterBusy(false); return;}

    const available = a.qty(rackCode, sku.code).available;
    if (total < 1 || total > available) {
      flashBanner(t('stockNotAdded'), t('stockMaxHereFmt', {max: available}));
      setCounterBusy(false);
      return;
    }

    // 1. Create OUT draft
    const created = await a.createSheet({type: 'out'});
    if ('error' in created) {
      flashBanner(t('stockNotCreated'), created.error);
      setCounterBusy(false);
      return;
    }
    const sheetId = created.id;

    // 2. Add line (reserve)
    const packMode = app.countMode === 'box';
    const packQty = packMode ? pack : sku.pack;
    const lineErr = await a.addSheetLine({
      sheet: sheetId,
      sku: sku.id,
      rack: rack.id,
      qtyUnits: total,
      packMode,
      packQty,
      boxCount: packMode ? boxes : null,
    });
    if (lineErr) {
      flashBanner(t('stockNotAdded'), lineErr);
      setCounterBusy(false);
      return;
    }

    // 3. Open sheet
    const openErr = await a.openSheet({sheet: sheetId});
    if (openErr) {
      flashBanner(t('stockNotOpened'), openErr);
      setCounterBusy(false);
      return;
    }

    // 4. Assign to self
    const assignErr = await a.assignSheetResult({sheet: sheetId, picker: a.meId});
    if (assignErr?.error && !isAlreadyDone(assignErr, a.me?.name ?? '')) {
      flashBanner(t('stockNotOpened'), assignErr.error);
      setCounterBusy(false);
      return;
    }

    // 5. Remember last rack and land on PickerLine
    a.setLastUsedRack(rackCode);
    setCounterBusy(false);
    const newSheet = await a.sheetById(sheetId);
    const lineId = newSheet?.lines[0]?.id;
    if (lineId) {
      navigation.replace('PickerLine', {lineId});
    }
  };

  /** Counter handover: confirmReceipt on the sheet the FM just picked. */
  const handOverAndClose = async () => {
    if (!sheet || handoverBusy) {return;}
    setHandoverBusy(true);
    const err = await appRef.current.confirmReceipt({sheet: sheet.id});
    setHandoverBusy(false);
    if (err) {
      flashBanner(t('stockNotOpened'), err);
      return;
    }
    hapticSuccess();
    appRef.current.say(t('stockHandoverDoneFmt', {number: sheet.number}));
    navigation.goBack();
  };

  const cells = identified ? rackCells(app, app.sheets, identified.id, identified.code) : [];

  return {
    app,
    sheet,
    lines,
    lineUnits,
    busy,
    assignBusy,
    assigning,
    picker,
    setPicker,
    free: app.freePickers(),
    identified,
    cells,
    editor: editor && {
      sku: editor.sku,
      rack: editor.rack,
      units,
      boxes,
      pack,
      setPackQty,
      total,
      level: levelOf(app, editor.rack),
      word: wordFor(levelOf(app, editor.rack)),
      available: app.qty(editor.rack, editor.sku.code).available,
      discard: () => setEditor(null),
    },
    /** `paramRack` preselects a tile; nothing else is pre-decided. */
    preRack: paramRack ?? null,
    offer,
    clearOffer,
    continueDraft: (id: string) => setSheetId(id),
    accept,
    neverReceived,
    clearNeverReceived: () => setNeverReceived(null),
    closeTiles: () => setIdentified(null),
    setUnits,
    setBoxes,
    openEditor: (sku: Sku, rack: string) => {
      setUnits(1);
      setBoxes(1);
      setPackQty(sku.pack >= 1 ? sku.pack : 1);
      setEditor({sku, rack});
    },
    addLine,
    removeLine,
    finish,
    assign,
    close,
    keepDraft,
    cancelAndLeave,
    closing,
    // ---- Counter mode ----
    counterMode,
    setCounterMode,
    counterSku,
    counterBusy,
    handoverBusy,
    reserveAndTakeOver,
    handOverAndClose,
    reservingSheets: identified
      ? reservingSheets(app.sheets, identified.code)
      : [],
  };
};

const levelOf = (app: ReturnType<typeof useAppData>, code: string) =>
  (app.racks.find(r => r.code === code)?.fillLevel ?? 0) as 0 | 1 | 2 | 3 | 4;
