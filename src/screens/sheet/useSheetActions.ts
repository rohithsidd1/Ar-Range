import {useCallback, useRef, useState} from 'react';
import type {Go} from '../../navigation/go';

import {isAlreadyDone} from '../../lib/idempotent';
import {confirm, error as hapticError, success as hapticSuccess} from '../../platform';
import {useAppData} from '../../store/AppStore';
import type {SheetActionDef} from '../../store/selectors';
import type {Sheet} from '../../store/types';
import {useStrings} from '../../i18n/useStrings';

/**
 * SHEET ACTIONS — the store calls behind the bottom bar and the two sheets.
 *
 * Every handler here is the behaviour the old `SheetDetailScreen` had, with
 * one change the frames forced: a refusal from the server is surfaced as an
 * inline banner (`notice`) instead of a toast, because `23 — Assign, busy
 * refused` draws it inside the sheet.
 */
export const useSheetActions = (
  sheet: Sheet,
  number: string,
  go: Go,
  onDone: () => Promise<void>,
) => {
  const t = useStrings();
  const app = useAppData();
  const [busy, setBusy] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [assignOpen, setAssignOpen] = useState<'assign' | 'reassign' | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const appRef = useRef(app);
  appRef.current = app;
  const busyRef = useRef(busy);
  busyRef.current = busy;

  const doAssign = useCallback(
    async (pickerId: string) => {
      const a = appRef.current;
      const mode = assignOpen;
      setAssignOpen(null);
      if (!mode) return;
      setBusy(true);
      const result =
        mode === 'assign'
          ? await a.assignSheetResult({sheet: sheet.id, picker: pickerId})
          : await a.reassignSheetResult({sheet: sheet.id, picker: pickerId});
      setBusy(false);
       const name = a.users.find(u => u.id === pickerId)?.name || t('sheetEvSomeone');
      if (result.error) {
        if (isAlreadyDone(result, name)) {
          hapticSuccess();
          a.say(name);
          await onDone();
          return;
        }
        // A refused assign is a failure the user is looking at, so it buzzes
        // as well as showing the banner inside the sheet (`23 — Assign, busy
        // refused`).
        hapticError();
        setNotice(result.error);
        return;
      }
      hapticSuccess();
      a.say(`${number} → ${name}`);
      await onDone();
    },
     [assignOpen, number, onDone, sheet.id, t],
  );

  const doCancel = useCallback(
    async (why: string) => {
      const a = appRef.current;
      if (busyRef.current || !why.trim()) return;
      setBusy(true);
      const result = await a.cancelSheetResult({sheet: sheet.id, reason: why.trim()});
      setBusy(false);
      if (result.error) {
        if (isAlreadyDone(result)) {
          hapticSuccess();
          setCancelOpen(false);
          a.say(number);
          await onDone();
          return;
        }
        hapticError();
        setNotice(result.error);
        return;
      }
      hapticSuccess();
      setCancelOpen(false);
       a.say(t('sheetCancelledFmt', {number}));
      await onDone();
    },
     [number, onDone, sheet.id, t],
  );

  const doTakeBack = useCallback(async () => {
    const a = appRef.current;
    if (busyRef.current) return;
    // Take-back writes immediately, so it asks first with the effect in the
    // question: the picker loses the sheet and it waits for a new one.
    const holder = sheet.assignedToName ?? sheet.createdByName;
    const ok = await confirm({
      title: t('sheetTakeBackTitleFmt', {number}),
      body: t('sheetTakeBackBodyFmt', {name: holder}),
      ok: t('sheetTakeBack'),
      cancel: t('cancel'),
    });
    if (!ok || busyRef.current) return;
    setBusy(true);
    const err = await a.unassignSheet({sheet: sheet.id});
    setBusy(false);
    if (err) {
      hapticError();
      setNotice(err);
      return;
    }
    hapticSuccess();
    a.say(number);
    await onDone();
  }, [number, onDone, sheet.assignedToName, sheet.createdByName, sheet.id, t]);

  const doReceive = useCallback(async () => {
    const a = appRef.current;
    if (busyRef.current) return;
    // Receipt closes the sheet and moves every unit into stock, so it asks
    // first with the count in the question.
    const ok = await confirm({
      title: t('sheetReceiveTitleFmt', {number}),
      body: t('sheetReceiveBodyFmt', {n: a.derived(sheet).totalUnits.toLocaleString('en-IN')}),
      ok: t('sheetReceived'),
      cancel: t('cancel'),
    });
    if (!ok || busyRef.current) return;
    setBusy(true);
    const result = await a.confirmReceiptResult({sheet: sheet.id});
    setBusy(false);
    if (result.error) {
      if (isAlreadyDone(result)) {
        hapticSuccess();
        a.say(number);
        await onDone();
        return;
      }
      hapticError();
      setNotice(result.error);
      return;
    }
    hapticSuccess();
    a.say(number);
    await onDone();
  }, [number, onDone, sheet, t]);

  const doDelete = useCallback(async () => {
    const a = appRef.current;
    if (busyRef.current) return;
    const ok = await confirm({
      title: t('sheetsDeleteDraftTitleFmt', {number}),
      body: t('sheetsDeleteDraftBody'),
      ok: t('sheetsDeleteDraft'),
      cancel: t('cancel'),
      destructive: true,
    });
    if (!ok) return;
    setBusy(true);
    const result = await a.deleteDraftResult({sheet: sheet.id});
    setBusy(false);
    if (result.error) {
      hapticError();
      setNotice(result.error);
      return;
    }
    hapticSuccess();
    a.say(t('sheetsDeleteDraftDoneFmt', {number}));
    go('Sheets');
  }, [go, number, sheet.id, t]);

  const runAction = useCallback(
    (key: SheetActionDef['key']) => {
      setNotice(null);
      if (key === 'continue' || key === 'addLines') {
        go(sheet.type === 'in' ? 'StockIn' : 'StockOut', {
          sheetId: sheet.id,
        });
        return;
      }
      if (key === 'assign' || key === 'reassign') {
        setAssignOpen(key);
        return;
      }
      if (key === 'cancel') {
        setCancelOpen(true);
        return;
      }
      if (key === 'delete') {
        void doDelete();
        return;
      }
      if (key === 'takeBack') {
        void doTakeBack();
        return;
      }
      if (key === 'received') {
        void doReceive();
      }
    },
    [doDelete, doReceive, doTakeBack, go, sheet.id, sheet.type],
  );

  return {
    busy,
    cancelOpen,
    assignOpen,
    notice,
    setCancelOpen,
    setAssignOpen,
    doAssign,
    doCancel,
    runAction,
  };
};
