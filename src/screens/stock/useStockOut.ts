import React, {useCallback, useEffect, useRef, useState} from 'react';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../../navigation/types';
import {useAppData} from '../../store/AppStore';
import {useStrings} from '../../i18n/useStrings';
import type {Sku} from '../../store/types';
import {
  liveLines,
  unitsOf,
  useFlashBanner,
  useOfferDraft,
  useParamSheet,
  usePendingFirst,
  type PendingFirst,
  type StockApp,
} from './shared';
import {
  confirmRemoveLine,
  finishDoneSheet,
  finishOutLine,
} from './flows';
import {findFreshDraft} from './shared';
import {rackCells, reservingSheets, wordFor} from './selectors';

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
  const app = useAppData();
  const appRef = useRef(app) as React.MutableRefObject<StockApp>;
  appRef.current = app;

  const [sheetId, setSheetId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [units, setUnits] = useState(1);
  const [boxes, setBoxes] = useState(1);
  /**
   * Units in one box, for THIS line — the catalog's pack size on open, and the
   * user's to change while the sheet is up. State, not a read of `sku.pack`,
   * because it is written: the line carries the pack it was reserved with, so a
   * sheet that said 12 units a box must not collapse into the catalog's 10.
   */
  const [packQty, setPackQty] = useState(1);
  /** The item the rack tiles are showing — `21 — Rack tiles`. */
  const [identified, setIdentified] = useState<Sku | null>(null);
  /** The rack the line editor is reserving from — `21 — Line editor`. */
  const [editor, setEditor] = useState<{sku: Sku; rack: string} | null>(null);
  const [neverReceived, setNeverReceived] = useState<string | null>(null);
  const [closing, setClosing] = useState(false);
  const identifiedRef = useRef(identified);
  identifiedRef.current = identified;
  const editorRef = useRef(editor);
  editorRef.current = editor;
  const pendingFirst = useRef<PendingFirst | null>(null);
  const openedFromParam = useRef(false);

  const sheet = sheetId ? app.sheetById(sheetId) : undefined;
  const lines = liveLines(sheet);
  const lineUnits = unitsOf(sheet?.lines || []);
  const pack = editor ? (packQty >= 1 ? packQty : 1) : 1;
  const total = app.countMode === 'box' ? boxes * pack : units;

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
  const finishAddLineRef = useRef(finishAddLine);
  finishAddLineRef.current = finishAddLine;
  usePendingFirst(
    'out',
    setSheetId,
    finishAddLineRef,
    pendingFirst,
    appRef,
    app.sheets,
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
      beforeIds: [],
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
    args.beforeIds = a.myDrafts().map(x => x.id);
    const err = await a.createSheet({type: 'out'});
    if (err) {
      setBusy(false);
       flashBanner(t('stockNotCreated'), err);
      return;
    }
    const created = findFreshDraft(appRef, 'out', args.beforeIds);
    if (created) {
      setSheetId(created.id);
      await finishAddLine(created.id, created.number, args);
      return;
    }
    pendingFirst.current = args;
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
      () => undefined,
       {notOpened: t('stockNotOpened'), isOpen: t('stockIsOpenFmt', {number: sheet?.number ?? ''})},
    );
    navigation.goBack();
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

  const cells = identified ? rackCells(app, app.sheets, identified.id, identified.code) : [];

  return {
    app,
    sheet,
    lines,
    lineUnits,
    busy,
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
    close,
    keepDraft,
    cancelAndLeave,
    closing,
    reservingSheets: identified
      ? reservingSheets(app.sheets, identified.code)
      : [],
  };
};

const levelOf = (app: ReturnType<typeof useAppData>, code: string) =>
  (app.racks.find(r => r.code === code)?.fillLevel ?? 0) as 0 | 1 | 2 | 3 | 4;
