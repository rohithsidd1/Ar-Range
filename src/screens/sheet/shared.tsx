import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../../navigation/types';
import {sharedTr} from '../../i18n/langStore';
import type {
  IssueKind,
  IssueResolution,
  Sheet,
  SheetEvent,
  Sku,
  User,
} from '../../store/types';
import type {PillTone} from '../../theme/tokens';

export type Props = NativeStackScreenProps<RootStackParamList, 'SheetDetail'>;

const FILL_KEYS = ['fillEmpty', 'fillLow', 'fillHalf', 'fillHigh', 'fillFull'];

export const ISSUE_KIND_LABEL: Record<IssueKind, string> = {
  rack_full: 'inboxKindRackFull',
  short_stock: 'inboxKindShortStock',
  wrong_item: 'inboxKindWrongItem',
  damaged: 'inboxKindDamaged',
  other: 'inboxKindOther',
};

export const RESOLUTION_LABEL: Record<IssueResolution, string> = {
  accepted_count: 'inboxResAccepted',
  rack_changed: 'inboxResRackChanged',
  sent_back: 'inboxResSentBack',
  dismissed: 'inboxResDismissed',
  to_backlog: 'inboxResToBacklog',
};

const STATUS_KEY: Record<Sheet['status'], string> = {
  draft: 'statusDraft',
  open: 'statusNeedsPicker',
  assigned: 'statusAssigned',
  in_progress: 'statusInProgress',
  picked: 'statusAtDesk',
  completed: 'statusDone',
  cancelled: 'statusCancelled',
};
export const statusLabel = (status: Sheet['status']): string => sharedTr(STATUS_KEY[status]);

export const statusTone = (status: Sheet['status']): PillTone =>
  status === 'picked'
    ? 'out'
    : status === 'in_progress' || status === 'completed'
      ? 'in'
      : status === 'cancelled'
        ? 'bad'
        : 'neutral';

/** Timeline disc tint per event, so a problem never reads as progress. */
export const eventTone = (kind: SheetEvent['kind']) => {
  switch (kind) {
    case 'line_escalated':
      return 'red' as const;
    case 'line_confirmed':
    case 'completed':
    case 'issue_resolved':
      return 'green' as const;
    case 'picked':
    case 'assigned':
      return 'blue' as const;
    case 'line_cancelled':
    case 'cancelled':
      return 'red' as const;
    case 'line_backlogged':
      return 'amber' as const;
    case 'backlog_kept_at_desk':
      return 'amber' as const;
    case 'backlog_received':
      return 'blue' as const;
    case 'line_from_backlog':
      return 'green' as const;
    default:
      return 'grey' as const;
  }
};

/** Glyph colour for a timeline disc — never hue alone, the row has a word. */
export const glyphFor = (color: {
  statusText: {red: string; green: string; blue: string; amber: string; grey: string};
  ink: string;
}) => ({
  red: color.statusText.red,
  green: color.statusText.green,
  blue: color.statusText.blue,
  amber: color.statusText.amber,
  grey: color.ink,
});

export const atTime = (iso: string | null): string => {
  if (!iso) return '';
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return '';
  return new Intl.DateTimeFormat(undefined, {
    hour: 'numeric', minute: '2-digit', numberingSystem: 'latn',
  }).format(date);
};

export const strOf = (v: unknown): string => (typeof v === 'string' ? v : '');

export const numOf = (v: unknown): number | null =>
  typeof v === 'number' && Number.isFinite(v) ? v : null;

export const eventSentence = (
  e: SheetEvent,
  users: User[],
  skus: Sku[],
): string => {
  const p = e.payload;
  const userName = (id: string): string =>
     users.find(u => u.id === id)?.name || sharedTr('sheetEvSomeone');
  const skuName = (id: string): string =>
     skus.find(s => s.id === id)?.name || sharedTr('sheetEvAnItem');
  switch (e.kind) {
    case 'created':
       return sharedTr('sheetEvCreated');
    case 'line_added': {
      const qty = numOf(p.qty_units) ?? numOf(p.qty) ?? 0;
       const sku = strOf(p.sku_id) ? skuName(strOf(p.sku_id)) : sharedTr('sheetEvAnItem');
       const rack = strOf(p.rack_code) || sharedTr('sheetEvARack');
       const merged = p.merged === true ? sharedTr('sheetEvMerged') : '';
       return sharedTr('sheetEvLineAddedFmt', {qty, sku, rack, merged});
    }
    case 'line_removed':
       return sharedTr('sheetEvLineRemoved');
    case 'opened':
       return sharedTr('sheetEvOpened');
    case 'assigned': {
      const name = strOf(p.picker_name) || userName(strOf(p.picker_id));
       return sharedTr('sheetEvAssignedFmt', {name});
    }
    case 'reassigned': {
      const toName = strOf(p.to_name);
       if (!strOf(p.to) && !toName) return sharedTr('sheetEvTakenBack');
       return sharedTr('sheetEvMovedFmt', {name: toName || userName(strOf(p.to))});
    }
    case 'line_confirmed': {
      const qty = numOf(p.qty) ?? 0;
       const rack = strOf(p.rack_code) || sharedTr('sheetEvARack');
      const fill = numOf(p.fill_level);
      const fillBit =
         fill != null && FILL_KEYS[fill] ? sharedTr('sheetEvFillFmt', {word: sharedTr(FILL_KEYS[fill])}) : '';
       return sharedTr('sheetEvConfirmedFmt', {qty, rack, fill: fillBit});
    }
    case 'line_escalated': {
      const kind = strOf(p.kind);
      const label =
         (ISSUE_KIND_LABEL[kind as IssueKind] ? sharedTr(ISSUE_KIND_LABEL[kind as IssueKind]) : kind) || sharedTr('sheetProblemTag');
      const counted = numOf(p.counted_qty);
       return sharedTr('sheetEvRaisedFmt', {label, counted: counted != null ? sharedTr('sheetEvCountedFmt', {n: counted}) : ''});
    }
    case 'issue_resolved': {
      const res = strOf(p.resolution);
       return sharedTr('sheetEvResolvedFmt', {label: (RESOLUTION_LABEL[res as IssueResolution] ? sharedTr(RESOLUTION_LABEL[res as IssueResolution]) : res) || sharedTr('sheetEvDone')});
    }
    case 'line_cancelled':
       return sharedTr('sheetEvLineCancelled');
    case 'line_backlogged': {
      const qty = numOf(p.qty) ?? 0;
      const item = strOf(p.item) || sharedTr('sheetEvAnItem');
      return sharedTr('sheetEvToDeskFmt', {qty, item});
    }
    case 'backlog_kept_at_desk': {
      const qty = numOf(p.qty) ?? 0;
      const item = strOf(p.item) || sharedTr('sheetEvAnItem');
      return sharedTr('sheetEvKeptAtDeskFmt', {qty, item});
    }
    case 'backlog_received': {
      const qty = numOf(p.qty) ?? 0;
      const item = strOf(p.item) || sharedTr('sheetEvAnItem');
       return sharedTr('sheetEvDeskReceivedFmt', {qty, item});
    }
    case 'line_from_backlog': {
      const qty = numOf(p.qty_units) ?? numOf(p.qty) ?? 0;
      const item = strOf(p.item) || sharedTr('sheetEvAnItem');
      const rack = strOf(p.rack_code) || sharedTr('sheetEvARack');
       return sharedTr('sheetEvFromDeskFmt', {qty, item, rack});
    }
    case 'picked':
       return sharedTr('sheetEvPicked');
    case 'completed':
       return sharedTr('sheetEvCompleted');
    case 'cancelled': {
      const reason = strOf(p.reason);
       return reason ? sharedTr('sheetEvCancelledFmt', {reason}) : sharedTr('sheetEvCancelled');
    }
  }
};
