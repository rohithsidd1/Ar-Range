import {useEffect, useRef, useState} from 'react';

import {error as hapticError} from '../../platform';
import {sharedTr} from '../../i18n/langStore';
import type {CatalogRequest, Sheet, Sku} from '../../store/types';
import type {PillTone} from '../../theme/tokens';

export type PendingFirst = {
  skuId: string;
  skuName: string;
  rackId: string;
  rackCode: string;
  qtyUnits: number;
  packMode: boolean;
  packQty: number;
  boxCount: number | null;
  beforeQty: number;
  parcelId?: string | null;
  parcelExpected?: number | null;
};

/** One mixed parcel: outer box + its inner scans. */
export type ParcelState = {
  id: string;
  expected: number;
  sealed: boolean;
};

/** Parse `MIX-8`, `MIX8`, `8` style outer labels into a count. Null = manual. */
export const parseOuterCount = (code: string): number | null => {
  const m = code.trim().toUpperCase().match(/(?:MIX|PARCEL|BOX|OUTER)[^\d]*(\d{1,3})/);
  if (m) {
    const n = Number(m[1]);
    if (Number.isFinite(n) && n >= 1 && n <= 500) return n;
  }
  const only = code.trim().match(/^(\d{1,3})$/);
  if (only) {
    const n = Number(only[1]);
    if (Number.isFinite(n) && n >= 1 && n <= 500) return n;
  }
  return null;
};

export const nextParcelId = (sheetNumber: string | undefined, seq: number): string => {
  const base = (sheetNumber || 'NEW').replace(/[^A-Za-z0-9]/g, '').slice(-6) || 'NEW';
  return `MX-${base}-${String(seq).padStart(2, '0')}`;
};

/** Live parcel rows on this sheet for one parcel id. */
export const parcelLines = (sheet: Sheet | undefined, parcelId: string) =>
  liveLines(sheet).filter(l => l.parcelId === parcelId);

/** All open (unsealed) parcel ids on the sheet. */
export const openParcels = (sheet: Sheet | undefined): ParcelState[] => {
  const map = new Map<string, ParcelState>();
  for (const l of liveLines(sheet)) {
    if (!l.parcelId) continue;
    if (!map.has(l.parcelId)) {
      map.set(l.parcelId, {
        id: l.parcelId,
        expected: l.parcelExpected ?? 0,
        sealed: l.parcelSealed,
      });
    } else {
      const cur = map.get(l.parcelId)!;
      cur.sealed = cur.sealed && l.parcelSealed;
      cur.expected = Math.max(cur.expected, l.parcelExpected ?? 0);
    }
  }
  return [...map.values()].filter(p => !p.sealed);
};

export const byCreatedDesc = (a: Sheet, b: Sheet) =>
  b.createdAt.localeCompare(a.createdAt);

/** The gauge words, shared by every surface that draws a `FillBar`. */
export const fillWord = (level: number): string =>
  sharedTr(['fillEmpty', 'fillLow', 'fillHalf', 'fillHigh', 'fillFull'][Math.max(0, Math.min(4, level))]);

/**
 * What the stock screens need from the store, and nothing more. Each screen
 * holds its store in a ref so the scan callbacks never close over a stale
 * render; this is the shape those refs are typed against.
 */
export type StockApp = {
  setBanner: (b: {title: string; text: string} | null) => void;
  myDrafts: () => Sheet[];
  sheetById: (id: string) => Sheet | undefined;
  removeSheetLine: (args: {line: string}) => Promise<string | null>;
  openSheet: (args: {sheet: string}) => Promise<string | null>;
  cancelSheet: (args: {sheet: string; reason: string}) => Promise<string | null>;
  createSheet: (args: {type: 'in' | 'out'}) => Promise<{id: string; number: string} | {error: string}>;
  addSheetLine: (args: {
    sheet: string;
    sku: string;
    rack: string;
    qtyUnits: number;
    packMode: boolean;
    packQty: number;
    boxCount: number | null;
  }) => Promise<string | null>;
  addParcelLine: (args: {
    sheet: string;
    sku: string;
    rack: string;
    qtyUnits: number;
    packMode: boolean;
    packQty: number;
    boxCount: number | null;
    parcelId: string;
    parcelExpected: number;
  }) => Promise<string | null>;
  sealParcel: (args: {sheet: string; parcelId: string}) => Promise<string | null>;
  confirmReceipt: (args: {sheet: string}) => Promise<string | null>;
  assignSheetResult: (args: {sheet: string; picker: string}) => Promise<ActionResult>;
  setLastUsedRack: (code: string) => void;
  meId: string;
  me: User | null;
  countMode: CountMode;
  setCountMode: (mode: CountMode) => void;
  sheets: Sheet[];
  freePickers: () => PickerStatus[];
  users: User[];
  requestRack: (args: {sku: string; reason: string; scope: 'one_time' | 'permanent'; sheet?: string | null; proposedRack?: string | null}) => Promise<string | null>;
  skuByBar: (barcode: string) => Sku | undefined;
  qty: (
    rack: string,
    skuCode: string,
  ) => {onHand: number; available: number; reserved: number; incoming: number};
  pendingRequests: () => CatalogRequest[];
  racks: Array<{id: string; code: string; fillLevel: number}>;
  say: (t: string) => void;
};

/** The caption tag's tone, from the sheet status the screen already holds. */
export const tagToneFor = (status: string): PillTone => {
  switch (status) {
    case 'open':
      return 'warn';
    case 'picked':
      return 'out';
    case 'done':
      return 'ok';
    default:
      return 'neutral';
  }
};

/** `Saved 11:06` — the caption row's right side. */
export const savedLabel = (
  iso: string | null | undefined,
): string | undefined => {
  if (!iso) return undefined;
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return undefined;
  return new Intl.DateTimeFormat(undefined, {
    hour: 'numeric', minute: '2-digit', numberingSystem: 'latn',
  }).format(date);
};

/** Live lines only — a cancelled line is not on the sheet. */
export const liveLines = (sheet: Sheet | undefined) =>
  (sheet?.lines || []).filter(l => l.status !== 'cancelled');

export const unitsOf = (lines: Sheet['lines']) =>
  lines.filter(l => l.status !== 'cancelled').reduce((n, l) => n + l.qtyUnits, 0);

/** `Done` is refused on an empty sheet, and so is the pill that calls it. */
export const canFinish = (sheet: Sheet | undefined) =>
  liveLines(sheet).length > 0;

export const useFlashBanner = (appRef: React.MutableRefObject<StockApp>) => {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  return (title: string, text: string) => {
    // The one funnel every failed stock write goes through — a refused open, a
    // line that would not add, a save the server rejected — so the error
    // haptic is written once instead of at each call site.
    hapticError();
    appRef.current.setBanner({title, text});
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      appRef.current.setBanner(null);
    }, 3000);
  };
};

/** Resolve the `sheetId` route param, or leave with a spoken reason. */
export const useParamSheet = (
  type: 'in' | 'out',
  paramSheetId: string | undefined,
  setSheetId: (id: string) => void,
  navigation: {goBack: () => void},
  appRef: React.MutableRefObject<StockApp>,
  sheets: Sheet[],
  reason: string,
) => {
  const resolved = useRef(false);
  useEffect(() => {
    if (resolved.current || !paramSheetId) {
      return;
    }
    const s = appRef.current.sheetById(paramSheetId);
    if (!s) {
      return;
    }
    resolved.current = true;
    if (s.type === type && (s.status === 'draft' || s.status === 'open')) {
      setSheetId(s.id);
    } else {
      appRef.current.say(reason);
      navigation.goBack();
    }
  }, [sheets, navigation, paramSheetId, type, appRef, setSheetId, reason]);
};

/**
 * `20 — Draft found`: offer the newest draft of this direction exactly once,
 * as soon as the drafts have loaded. The screen renders the offer as a
 * BottomSheet; the hook only decides *whether* to offer, and the second value
 * is how the offer is taken back.
 */
export const useOfferDraft = (
  type: 'in' | 'out',
  paramSheetId: string | undefined,
  sheetId: string | null,
  appRef: React.MutableRefObject<StockApp>,
  sheets: Sheet[],
): readonly [Sheet | null, () => void] => {
  const offered = useRef(false);
  const [offer, setOffer] = useState<Sheet | null>(null);
  useEffect(() => {
    if (offered.current || paramSheetId || sheetId) {
      return;
    }
    /**
     * A draft with no live line is NOT offered.
     *
     * The sheet is created BEFORE the first line lands — that is how a scan on
     * a screen with no sheet gets one — so an empty draft is a real intermediate
     * state, and a real leftover whenever that first write is refused or the
     * user walks away mid-scan. `20 — Draft found` then opened on "Draft found ·
     * 0 lines", which is not work: there is nothing in it to resume, and taking
     * it just puts the user back on an empty sheet.
     *
     * Scoped here, not in `myDrafts`, on purpose. The selector also feeds
     * `beforeIds` for the first-line write, and the draft being looked for
     * there has zero lines BY DEFINITION — filtering the selector would make
     * that write unfindable and silently drop the first line of every sheet.
     */
    const drafts = appRef.current
      .myDrafts()
      .filter(s => s.type === type && liveLines(s).length > 0)
      .sort(byCreatedDesc);
    if (drafts.length === 0) {
      return;
    }
    offered.current = true;
    setOffer(drafts[0]);
  }, [sheets, paramSheetId, sheetId, type, appRef]);
  // `20 — Draft found` is an offer, not a route: Start new simply drops it.
  return [offer, () => setOffer(null)] as const;
};

;
