import React, {useCallback, useRef, useState} from 'react';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';

import {isAlreadyDone} from '../../lib/idempotent';
import {confirm} from '../../platform';
import type {RootStackParamList} from '../../navigation/types';
import {useAppData} from '../../store/AppStore';
import {useStrings} from '../../i18n/useStrings';
import type {Sheet, Sku} from '../../store/types';
import {success as hapticSuccess} from '../../platform';
import type {RackChoice} from './InLineEditor';
import {fillWord, canFinish, parcelLines, openParcels, nextParcelId, parseOuterCount} from './shared';
import {confirmRemoveLine, finishDoneSheet, finishInLine} from './flows';
import {
  liveLines,
  unitsOf,
  useFlashBanner,
  useOfferDraft,
  useParamSheet,
  type PendingFirst,
  type StockApp,
} from './shared';

type Nav = NativeStackNavigationProp<RootStackParamList>;

/** A scan that could not become a line. */
export type Refusal = {
  code: string;
  /** Set when the code is already waiting on a manager. */
  requested: boolean;
  at: string;
};

/**
 * Everything `StockInScreen` does, with no rendering in it. The scan
 * callbacks live in refs so a code read by the camera never lands on a stale
 * closure.
 */
export const useStockIn = (
  navigation: Nav,
  paramSheetId: string | undefined,
  paramRack: string | undefined,
  bannerUp: boolean,
) => {
  const t = useStrings();
  const app = useAppData();
  const appRef = useRef(app) as React.MutableRefObject<StockApp>;
  appRef.current = app;

  const [sheetId, setSheetId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [assignBusy, setAssignBusy] = useState(false);
  const [units, setUnits] = useState(1);
  const [boxes, setBoxes] = useState(1);
  /**
   * Units in one box, for THIS line — the catalog's pack size on open, and the
   * user's to change while the sheet is up.
   *
   * It is state rather than a read of `sku.pack` because it is written: the
   * line carries the pack it was counted with (`packQty`), so a sheet that
   * said 12 units a box and a catalog that says 10 must not collapse into one
   * number. Seeded from the catalog every time the editor opens, so the next
   * scan starts from what the item really is.
   */
  const [packQty, setPackQty] = useState(1);
  const [editor, setEditor] = useState<{sku: Sku; rack: string} | null>(null);
  const [refusal, setRefusal] = useState<Refusal | null>(null);
  const [picker, setPicker] = useState<string | null>(null);
  /** The item whose rack request sheet is open. */
  const [requesting, setRequesting] = useState<Sku | null>(null);
  /** Items with a rack request waiting on a manager this session. */
  const [requestedSkuIds, setRequestedSkuIds] = useState<string[]>([]);
  /** Mixed-parcel mode: single scans vs one-outer-many-inners. */
  const [mode, setMode] = useState<'single' | 'mixed'>('single');
  /** The open parcel being filled. Null = none open. */
  const [activeParcel, setActiveParcel] = useState<{id: string; expected: number} | null>(null);
  /** Outer-box draft: scanned outer code + editable expected count. */
  const [opener, setOpener] = useState<{outerCode: string; expected: number} | null>(null);
  const [parcelSeq, setParcelSeq] = useState(1);
  const [sealBusy, setSealBusy] = useState(false);
  const editorRef = useRef(editor);
  editorRef.current = editor;

  const sheet = sheetId ? app.sheetById(sheetId) : undefined;
  const lines = liveLines(sheet);
  const lineUnits = unitsOf(sheet?.lines || []);
  const pack = editor ? (packQty >= 1 ? packQty : 1) : 1;
  const total = app.countMode === 'box' ? boxes * pack : units;
  const assigning = !!sheet && sheet.status !== 'draft';

  const [offer, clearOffer] = useOfferDraft('in', paramSheetId, sheetId, appRef, app.sheets);
  const flashBanner = useFlashBanner(appRef);
   useParamSheet('in', paramSheetId, setSheetId, navigation, appRef, app.sheets, t('stockNotInSheet'));

  const accept = useCallback(
    (code: string) => {
      if (editorRef.current || bannerUp || refusal) {return;}
      const a = appRef.current;
      const sku = a.skuByBar(code) as Sku | undefined;
      // Mixed mode with no open parcel: an SKU scan is a mistake — the outer
      // box comes first. Anything else is treated as the outer label.
      if (mode === 'mixed' && !activeParcel && !opener) {
        if (sku) {
          flashBanner(t('parcelScanOuterFirst'), t('parcelScanOuterFirstBody'));
          return;
        }
        const parsed = parseOuterCount(code);
        setOpener({outerCode: code, expected: parsed ?? 4});
        return;
      }
      if (sku) {
        setEditor({
          sku,
          rack:
            paramRack &&
            rackChoices(a, sku.id, sheetId).some(r => r.code === paramRack)
              ? paramRack
              : '',
        });
        setUnits(1);
        setBoxes(1);
        setPackQty(sku.pack >= 1 ? sku.pack : 1);
        return;
      }
      const wanted = a
        .pendingRequests()
        .find((r: {barcode: string}) => r.barcode === code);
      if (wanted) {
        const ms = new Date(wanted.createdAt ?? '').getTime();
        setRefusal({
          code,
          requested: true,
           at: Number.isFinite(ms) ? new Intl.DateTimeFormat(undefined, {hour: 'numeric', minute: '2-digit', numberingSystem: 'latn'}).format(new Date(ms)) : '',
        });
        return;
      }
      setRefusal({code, requested: false, at: ''});
    },
    [appRef, bannerUp, paramRack, refusal, sheetId, mode, activeParcel, opener, flashBanner, t],
  );

  const finishAddLine = useCallback(
    async (targetId: string, targetNumber: string, p: PendingFirst) => {
      await finishInLine(
        appRef,
        setBusy,
        flashBanner,
        () => setEditor(null),
        targetId,
        targetNumber,
        p,
         {notAdded: t('stockNotAdded'), added: (u, n, r, number) => t('stockAddedFmt', {units: u, name: n, rack: r, number})},
      );
    },
     [appRef, flashBanner, t],
  );
  const addLine = async () => {
    if (!editor || busy) {return;}
    const a = appRef.current;
    // The same effective rack the editor showed: the chosen one, or the only
    // bound rack when there is exactly one and nothing was chosen.
    const choices = rackChoices(a, editor.sku.id, sheetId);
    const rackCode = choices.some(c => c.code === editor.rack)
      ? editor.rack
      : choices.length === 1
        ? choices[0].code
        : '';
    const rack = a.racks.find(r => r.code === rackCode);
    if (!rack || total < 1) {return;}
    const sku = editor.sku;
    const packMode = app.countMode === 'box';
    const packQty = packMode ? pack : sku.pack;
    const current = sheetId ? a.sheetById(sheetId) : undefined;
    // Parcel scope: inside a parcel, merge lookup is parcel-only so two
    // parcels never collapse. Outside, parcel lines never merge.
    const existing = current
      ? liveLines(current).find(
          l =>
            l.skuId === sku.id &&
            l.rackId === rack.id &&
            l.packMode === packMode &&
            l.packQty === packQty &&
            (activeParcel ? l.parcelId === activeParcel.id : !l.parcelId),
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
      parcelId: activeParcel ? activeParcel.id : null,
      parcelExpected: activeParcel ? activeParcel.expected : null,
    };
    setBusy(true);
    if (current) {
      await finishAddLine(current.id, current.number, args);
      return;
    }
    const created = await a.createSheet({type: 'in'});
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
    // Accuracy gate: never open a sheet with an unsealed parcel.
    if (activeParcel || openParcels(sheet).length > 0) {
      flashBanner(t('parcelSealFirst'), t('parcelSealFirstBody'));
      return;
    }
    await finishDoneSheet(
      appRef,
      sheet,
      busy,
      setBusy,
      flashBanner,
      // The assign state is inline (`20 — Done, assign`), so opening stops
      // here; only an assignment goes on to the sheet detail.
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

  /** An inward draft keeps its lines, so closing never asks anything. */
  const close = () => {
     if (sheet) {app.say(t('stockDraftKeptFmt', {number: sheet.number}));}
    navigation.goBack();
  };

  const submitRackRequest = async (input: {
    reason: string;
    scope: 'one_time' | 'permanent';
    proposedRack: string | null;
  }) => {
    const sku = requesting;
    if (!sku) return null;
    setBusy(true);
    const err = await app.requestRack({
      sku: sku.id,
      reason: input.reason,
      scope: input.scope,
      sheet: sheetId ?? null,
      proposedRack: input.proposedRack,
    });
    setBusy(false);
    if (err) return err;
    setRequestedSkuIds(prev => [...new Set([...prev, sku.id])]);
    setRequesting(null);
    app.say(t('rackRequestWaiting'));
    return null;
  };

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
    offer,
    clearOffer,
    continueDraft: (id: string) => setSheetId(id),
    accept,
    refusal,
    clearRefusal: () => setRefusal(null),
    requesting,
    openRackRequest: (sku: Sku) => setRequesting(sku),
    closeRackRequest: () => setRequesting(null),
    submitRackRequest,
    requestedSkuIds,
    addLine,
    removeLine,
    finish,
    assign,
    close,
    canFinish: canFinish(sheet) && !activeParcel && openParcels(sheet).length === 0,
    // ---- Mixed parcel ----
    scanMode: mode,
    setScanMode: (m: 'single' | 'mixed') => {
      if (activeParcel || editor) return;
      setOpener(null);
      setMode(m);
    },
    opener,
    setOpenerExpected: (n: number) =>
      setOpener(o => (o ? {...o, expected: Math.max(1, Math.min(500, Math.floor(n) || 1))} : o)),
    closeOpener: () => setOpener(null),
    openParcelFromOpener: () => {
      if (!opener) return;
      const id = nextParcelId(sheet?.number, parcelSeq);
      setParcelSeq(s => s + 1);
      setActiveParcel({id, expected: opener.expected});
      app.say(t('parcelOpenedFmt', {id, n: opener.expected}));
      setOpener(null);
    },
    activeParcel,
    parcelScanned: activeParcel ? parcelLines(sheet, activeParcel.id).length : 0,
    parcelDuplicateOf: (barcode: string) => {
      if (!activeParcel) return 0;
      return parcelLines(sheet, activeParcel.id).filter(l => l.barcode === barcode).length;
    },
    sealParcel: async () => {
      if (!activeParcel || !sheet || sealBusy) return;
      const scanned = parcelLines(sheet, activeParcel.id).length;
      if (scanned !== activeParcel.expected) {
        flashBanner(t('parcelCountOff'), t('parcelCountOffBodyFmt', {s: scanned, e: activeParcel.expected}));
        return;
      }
      setSealBusy(true);
      const err = await app.sealParcel({sheet: sheet.id, parcelId: activeParcel.id});
      setSealBusy(false);
      if (err) {
        flashBanner(t('parcelNotSealed'), err);
        return;
      }
      const doneId = activeParcel.id;
      setActiveParcel(null);
      setMode('single');
      app.say(t('parcelSealedFmt', {id: doneId}));
    },
    sealBusy,
    cancelParcel: async () => {
      if (!activeParcel || !sheet) return;
      const rows = parcelLines(sheet, activeParcel.id);
      const ok = await confirm({
        title: t('parcelCancelTitleFmt', {id: activeParcel.id}),
        body: t('parcelCancelBodyFmt', {n: rows.length}),
        ok: t('parcelCancelOk'),
        cancel: t('cancel'),
        destructive: true,
      });
      if (!ok) return;
      setBusy(true);
      for (const l of rows) {
        await appRef.current.removeSheetLine({line: l.id});
      }
      setBusy(false);
      setActiveParcel(null);
      app.say(t('parcelCancelledFmt', {id: activeParcel.id}));
    },
    editor: editor && (() => {
      const bound = rackChoices(app, editor.sku.id, sheetId);
      // The chosen rack, or the only bound one when there is exactly one.
      const effectiveRack = bound.some(r => r.code === editor.rack)
        ? editor.rack
        : bound.length === 1
          ? bound[0].code
          : '';
      return {
        sku: editor.sku,
        rack: effectiveRack,
        units,
        boxes,
        pack,
        setPackQty,
        total,
        racks: bound,
        // Waiting is the store's truth once the sheet reloads; the local flag
        // covers the gap before it does.
        requested:
          requestedSkuIds.includes(editor.sku.id) ||
          app
            .pendingRackRequests()
            .some(
              r =>
                r.skuId === editor.sku.id &&
                (r.scope === 'permanent' || !sheetId || r.sheetId === sheetId),
            ),
        onRequestRack: () => setRequesting(editor.sku),
        requestable: app.can('request_rack'),
        existingQty: mergedOn(app, sheet, editor.sku, effectiveRack, packQtyOf(app, pack), activeParcel?.id ?? null),
        parcelTag: activeParcel
          ? {id: activeParcel.id, scanned: parcelLines(sheet, activeParcel.id).length, expected: activeParcel.expected}
          : null,
        setUnits,
        setBoxes,
        setRack: (rack: string) =>
          setEditor(e => (e ? {...e, rack} : e)),
        add: addLine,
        discard: () => setEditor(null),
      };
    })(),
  };
};

const packQtyOf = (app: ReturnType<typeof useAppData>, pack: number) =>
  app.countMode === 'box' ? pack : 0;

/**
 * Units already on the line this scan merges into. Zero means the scan is a
 * new line, which is what turns `Add N → RACK` into `Update to N`.
 */
const mergedOn = (
  app: ReturnType<typeof useAppData>,
  sheet: Sheet | undefined,
  sku: Sku,
  rackCode: string,
  packQty: number,
  parcelId: string | null,
) => {
  const rack = app.racks.find(r => r.code === rackCode);
  if (!sheet || !rack) {return 0;}
  return (
    liveLines(sheet).find(
      l => l.skuId === sku.id && l.rackId === rack.id && l.packQty === packQty && (l.parcelId ?? null) === parcelId,
    )?.qtyUnits ?? 0
  );
};

/**
 * THE ONLY RACKS AN IN LINE MAY NAME (§20).
 *
 * `racksFor(sku) ∪ overridesFor(sheet)` — the catalog links for this item plus
 * any one-time override the manager approved for this sheet. Nothing else is
 * offered: there is no free rack picker for an inward line, and each choice
 * carries the fill word and the rack's on-hand for the editor's card.
 */
const rackChoices = (
  app: ReturnType<typeof useAppData>,
  skuId: string,
  sheetId: string | null,
): RackChoice[] => {
  const overrides = sheetId ? app.overridesFor(sheetId)[skuId] || [] : [];
  const byId = new Map<string, (typeof app.racks)[number]>();
  app.racksFor(skuId).forEach(r => byId.set(r.id, r));
  overrides.forEach(r => byId.set(r.id, r));
  return [...byId.values()]
    .sort((a, b) => a.code.localeCompare(b.code))
    .map(r => ({
      code: r.code,
      level: r.fillLevel,
      word: fillWord(r.fillLevel),
      onHand: app.rackUnits(r.code),
    }));
};
