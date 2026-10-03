import {useCallback, useRef, useState} from 'react';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';

import {isAlreadyDone} from '../../lib/idempotent';
import {success as hapticSuccess} from '../../platform';
import {useAppData} from '../../store/AppStore';
import type {SheetActionDef} from '../../store/selectors';
import type {Sheet} from '../../store/types';
import type {RootStackParamList} from '../../navigation/types';
import {detailStrings as s} from './strings';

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
  navigation: NativeStackNavigationProp<RootStackParamList>,
  onDone: () => Promise<void>,
) => {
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
      const err =
        mode === 'assign'
          ? await a.assignSheet({sheet: sheet.id, picker: pickerId})
          : await a.reassignSheet({sheet: sheet.id, picker: pickerId});
      setBusy(false);
      const name = a.users.find(u => u.id === pickerId)?.name || 'picker';
      if (err) {
        if (isAlreadyDone(err, name)) {
          hapticSuccess();
          a.say(name);
          await onDone();
          return;
        }
        setNotice(err);
        return;
      }
      a.say(`${number} → ${name}`);
      await onDone();
    },
    [assignOpen, number, onDone, sheet.id],
  );

  const doCancel = useCallback(
    async (why: string) => {
      const a = appRef.current;
      if (busyRef.current || !why.trim()) return;
      setBusy(true);
      const err = await a.cancelSheet({sheet: sheet.id, reason: why.trim()});
      setBusy(false);
      if (err) {
        if (isAlreadyDone(err)) {
          hapticSuccess();
          setCancelOpen(false);
          a.say(number);
          await onDone();
          return;
        }
        setNotice(err);
        return;
      }
      setCancelOpen(false);
      a.say(`${number} ${s.cancelSheet.toLowerCase()}`);
      await onDone();
    },
    [number, onDone, sheet.id],
  );

  const doTakeBack = useCallback(async () => {
    const a = appRef.current;
    if (busyRef.current) return;
    setBusy(true);
    const err = await a.unassignSheet({sheet: sheet.id});
    setBusy(false);
    if (err) {
      setNotice(err);
      return;
    }
    a.say(number);
    await onDone();
  }, [number, onDone, sheet.id]);

  const doReceive = useCallback(async () => {
    const a = appRef.current;
    if (busyRef.current) return;
    setBusy(true);
    const err = await a.confirmReceipt({sheet: sheet.id});
    setBusy(false);
    if (err) {
      if (isAlreadyDone(err)) {
        hapticSuccess();
        a.say(number);
        await onDone();
        return;
      }
      setNotice(err);
      return;
    }
    a.say(number);
    await onDone();
  }, [number, onDone, sheet.id]);

  const runAction = useCallback(
    (key: SheetActionDef['key']) => {
      setNotice(null);
      if (key === 'continue' || key === 'addLines') {
        navigation.navigate(sheet.type === 'in' ? 'StockIn' : 'StockOut', {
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
      if (key === 'takeBack') {
        void doTakeBack();
        return;
      }
      if (key === 'received') {
        void doReceive();
      }
    },
    [doReceive, doTakeBack, navigation, sheet.id, sheet.type],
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
