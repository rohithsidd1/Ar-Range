import {useEffect, useRef} from 'react';
import {Alert} from 'react-native';
import {clockLabel} from '../../store/AppStore';
import type {Sheet} from '../../store/types';
import {success as hapticSuccess} from '../../platform';

export type PendingFirst = {
  beforeIds: string[];
  skuId: string;
  skuName: string;
  rackId: string;
  rackCode: string;
  qtyUnits: number;
  packMode: boolean;
  packQty: number;
  boxCount: number | null;
  beforeQty: number;
};

export const byCreatedDesc = (a: Sheet, b: Sheet) =>
  b.createdAt.localeCompare(a.createdAt);

type AppApi = {
  setBanner: (b: {title: string; text: string} | null) => void;
  myDrafts: () => Sheet[];
  sheetById: (id: string) => Sheet | undefined;
  setActionSheet: (s: any) => void;
  removeSheetLine: (args: {line: string}) => Promise<string | null>;
  openSheet: (args: {sheet: string}) => Promise<string | null>;
  cancelSheet: (args: {sheet: string; reason: string}) => Promise<string | null>;
  say: (t: string) => void;
};

export const useFlashBanner = (appRef: React.MutableRefObject<AppApi>) => {
  const bannerTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    return () => {
      if (bannerTimer.current) {
        clearTimeout(bannerTimer.current);
      }
    };
  }, []);
  const flashBanner = (title: string, text: string) => {
    const a = appRef.current;
    a.setBanner({title, text});
    if (bannerTimer.current) {
      clearTimeout(bannerTimer.current);
    }
    bannerTimer.current = setTimeout(() => {
      appRef.current.setBanner(null);
    }, 3000);
  };
  return flashBanner;
};

export const findFreshDraft = (
  appRef: React.MutableRefObject<AppApi>,
  type: 'in' | 'out',
  beforeIds: string[],
): Sheet | null => {
  const fresh = appRef.current
    .myDrafts()
    .filter(s => s.type === type && !beforeIds.includes(s.id))
    .sort(byCreatedDesc);
  return fresh.length > 0 ? fresh[0] : null;
};

export const useParamSheet = (
  type: 'in' | 'out',
  paramSheetId: string | undefined,
  setSheetId: (id: string) => void,
  navigation: {goBack: () => void},
  appRef: React.MutableRefObject<AppApi>,
  sheets: Sheet[],
) => {
  const paramResolved = useRef(false);
  useEffect(() => {
    if (paramResolved.current || !paramSheetId) {
      return;
    }
    const s = appRef.current.sheetById(paramSheetId);
    if (!s) {
      return;
    }
    paramResolved.current = true;
    if (s.type === type && (s.status === 'draft' || s.status === 'open')) {
      setSheetId(s.id);
    } else {
      appRef.current.say(
        type === 'out'
          ? 'That sheet is not an open outward sheet.'
          : 'That sheet is not an open inward sheet.',
      );
      navigation.goBack();
    }
  }, [sheets, navigation, paramSheetId, type, appRef, setSheetId]);
};

export const useOfferDraft = (
  type: 'in' | 'out',
  paramSheetId: string | undefined,
  sheetId: string | null,
  setSheetId: (id: string) => void,
  appRef: React.MutableRefObject<AppApi>,
  sheets: Sheet[],
) => {
  const offeredRef = useRef(false);
  useEffect(() => {
    if (offeredRef.current || paramSheetId || sheetId) {
      return;
    }
    const drafts = appRef.current
      .myDrafts()
      .filter(s => s.type === type)
      .sort(byCreatedDesc);
    if (drafts.length === 0) {
      return;
    }
    offeredRef.current = true;
    const d = drafts[0];
    const live = d.lines.filter(l => l.status !== 'cancelled');
    const unitsCount = live.reduce((n, l) => n + l.qtyUnits, 0);
    let started = '';
    const at = new Date(d.createdAt).getTime();
    if (Number.isFinite(at)) {
      started = `, started ${clockLabel(at)}`;
    }
    const a = appRef.current;
    a.setActionSheet({
      title: `Continue ${d.number}?`,
      body: `${live.length} lines · ${unitsCount} units${started}`,
      actions: [
        {
          label: 'CONTINUE',
          kind: 'accent',
          onPress: () => {
            a.setActionSheet(null);
            setSheetId(d.id);
          },
        },
        {
          label: 'START NEW',
          kind: 'plain',
          onPress: () => {
            a.setActionSheet(null);
          },
        },
      ],
    });
  }, [sheets, paramSheetId, sheetId, type, appRef, setSheetId]);
};

export const usePendingFirst = (
  type: 'in' | 'out',
  setSheetId: (id: string) => void,
  finishAddLineRef: React.MutableRefObject<
    (targetId: string, targetNumber: string, p: PendingFirst) => Promise<void>
  >,
  pendingFirst: React.MutableRefObject<PendingFirst | null>,
  appRef: React.MutableRefObject<AppApi>,
  sheets: Sheet[],
) => {
  useEffect(() => {
    if (!pendingFirst.current) {
      return;
    }
    const p = pendingFirst.current;
    const fresh = appRef.current
      .myDrafts()
      .filter(s => s.type === type && !p.beforeIds.includes(s.id))
      .sort(byCreatedDesc);
    if (fresh.length === 0) {
      return;
    }
    pendingFirst.current = null;
    const created = fresh[0];
    setSheetId(created.id);
    void finishAddLineRef.current(created.id, created.number, p);
  }, [sheets, type, appRef, setSheetId, finishAddLineRef, pendingFirst]);
};

export const confirmRemoveLine = (
  appRef: React.MutableRefObject<AppApi>,
  removingId: string | null,
  setRemovingId: (id: string | null) => void,
  flashBanner: (t: string, x: string) => void,
  lineId: string,
  name: string,
) => {
  if (removingId) return;
  Alert.alert('Remove line?', `${name} comes off this sheet.`, [
    {text: 'CANCEL', style: 'cancel'},
    {
      text: 'REMOVE',
      style: 'destructive',
      onPress: () => {
        setRemovingId(lineId);
        void (async () => {
          const err = await appRef.current.removeSheetLine({line: lineId});
          setRemovingId(null);
          if (err) {
            flashBanner('Not removed', err);
          }
        })();
      },
    },
  ]);
};

export const finishDoneSheet = async (
  appRef: React.MutableRefObject<AppApi>,
  sheet: Sheet | undefined,
  doneBusy: boolean,
  setDoneBusy: (b: boolean) => void,
  flashBanner: (t: string, x: string) => void,
  navigation: {replace: (s: string, p: any) => void},
) => {
  if (!sheet || doneBusy || sheet.lines.filter(l => l.status !== 'cancelled').length === 0) {
    return;
  }
  setDoneBusy(true);
  const err = await appRef.current.openSheet({sheet: sheet.id});
  setDoneBusy(false);
  if (err) {
    flashBanner('Not opened', err);
    return;
  }
  appRef.current.say(`${sheet.number} is open. Assign a picker.`);
  navigation.replace('SheetDetail', {id: sheet.id});
};

export const closeOutDraft = (appRef: React.MutableRefObject<AppApi>, sheet: Sheet | undefined, navigation: {goBack: () => void}, flashBanner: (t: string, x: string) => void) => {
  const a = appRef.current;
  if (!sheet) { navigation.goBack(); return; }
  const pending = sheet.lines.filter(l => l.status === 'pending');
  if (pending.length === 0) {
    void (async () => {
      const err = await a.cancelSheet({sheet: sheet.id, reason: 'Empty draft'});
      if (err) a.say(err);
      navigation.goBack();
    })();
    return;
  }
  const unitsCount = pending.reduce((n: number, l: any) => n + l.qtyUnits, 0);
  const rackCount = new Set(pending.map((l: any) => l.rackCode)).size;
  a.setActionSheet({
    title: 'Keep this draft?',
    body: `${sheet.number} is holding ${unitsCount} units reserved on ${rackCount} ${rackCount === 1 ? 'rack' : 'racks'}.`,
    actions: [
      {label: 'KEEP DRAFT', kind: 'accent', onPress: () => { a.setActionSheet(null); a.say(`Draft saved as ${sheet.number}.`); navigation.goBack(); }},
      {label: 'RELEASE & CANCEL', kind: 'plain', onPress: () => { a.setActionSheet(null); void (async () => { const err = await a.cancelSheet({sheet: sheet.id, reason: 'Draft cancelled'}); if (err) { flashBanner('Not cancelled', err); return; } navigation.goBack(); })(); }},
    ],
  });
};

export const closeInDraft = (appRef: React.MutableRefObject<AppApi>, sheet: Sheet | undefined, navigation: {goBack: () => void}) => {
  const a = appRef.current;
  if (!sheet) { navigation.goBack(); return; }
  const pending = sheet.lines.filter(l => l.status === 'pending');
  if (pending.length === 0) {
    void (async () => {
      const err = await a.cancelSheet({sheet: sheet.id, reason: 'Empty draft'});
      if (err) a.say(err);
      navigation.goBack();
    })();
    return;
  }
  a.say(`Draft saved as ${sheet.number}. Finish it from Sheets.`);
  navigation.goBack();
};

export const finishInLine = async (appRef: React.MutableRefObject<AppApi>, setEditorBusy: (b: boolean) => void, flashBanner: (t: string, x: string) => void, closeEditor: () => void, targetId: string, targetNumber: string, p: PendingFirst) => {
  const a: any = appRef.current;
  const err = await a.addSheetLine({sheet: targetId, sku: p.skuId, rack: p.rackId, qtyUnits: p.qtyUnits, packMode: p.packMode, packQty: p.packQty, boxCount: p.boxCount});
  setEditorBusy(false);
  if (err) { flashBanner('Not added', err); return; }
  a.setLastUsedRack(p.rackCode);
  hapticSuccess();
  if (p.beforeQty > 0) { a.say(`Added ${p.qtyUnits} × ${p.skuName} to ${p.rackCode} · ${targetNumber} · now ${p.beforeQty + p.qtyUnits} on this line`); }
  else { a.say(`Added ${p.qtyUnits} × ${p.skuName} to ${p.rackCode} · ${targetNumber}`); }
  closeEditor();
};
