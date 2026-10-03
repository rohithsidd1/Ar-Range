import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../../navigation/types';
import {clockLabel} from '../../store/AppStore';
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

export const FILL_LABELS = ['Empty', 'Low', 'Half', 'High', 'Full'];

export const ISSUE_KIND_LABEL: Record<IssueKind, string> = {
  rack_full: 'Rack full',
  short_stock: 'Short stock',
  wrong_item: 'Wrong item',
  damaged: 'Damaged',
  other: 'Other',
};

export const RESOLUTION_LABEL: Record<IssueResolution, string> = {
  accepted_count: 'Accepted count',
  rack_changed: 'Rack changed',
  sent_back: 'Sent back',
  dismissed: 'Dismissed',
};

export const statusLabel = (status: Sheet['status']): string => {
  if (status === 'in_progress') return 'In progress';
  return status[0].toUpperCase() + status.slice(1);
};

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
  const ms = new Date(iso).getTime();
  if (!Number.isFinite(ms)) return '';
  return clockLabel(ms);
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
    users.find(u => u.id === id)?.name || 'a picker';
  const skuName = (id: string): string =>
    skus.find(s => s.id === id)?.name || 'an item';
  switch (e.kind) {
    case 'created':
      return 'created the sheet';
    case 'line_added': {
      const qty = numOf(p.qty_units) ?? numOf(p.qty) ?? 0;
      const sku = strOf(p.sku_id) ? skuName(strOf(p.sku_id)) : 'an item';
      const rack = strOf(p.rack_code) || 'a rack';
      const merged = p.merged === true ? ' (merged into line)' : '';
      return `added ${qty} × ${sku} → ${rack}${merged}`;
    }
    case 'line_removed':
      return 'removed line';
    case 'opened':
      return 'opened for assignment';
    case 'assigned': {
      const name = strOf(p.picker_name) || userName(strOf(p.picker_id));
      return `assigned to ${name}`;
    }
    case 'reassigned': {
      const toName = strOf(p.to_name);
      if (!strOf(p.to) && !toName) return 'took the sheet back';
      return `moved to ${toName || userName(strOf(p.to))}`;
    }
    case 'line_confirmed': {
      const qty = numOf(p.qty) ?? 0;
      const rack = strOf(p.rack_code) || 'a rack';
      const fill = numOf(p.fill_level);
      const fillBit =
        fill != null && FILL_LABELS[fill] ? `, fill ${FILL_LABELS[fill]}` : '';
      return `confirmed ${qty} at ${rack}${fillBit}`;
    }
    case 'line_escalated': {
      const kind = strOf(p.kind);
      const label =
        ISSUE_KIND_LABEL[kind as IssueKind] || kind || 'a problem';
      const counted = numOf(p.counted_qty);
      return `raised ${label}${counted != null ? ` (counted ${counted})` : ''}`;
    }
    case 'issue_resolved': {
      const res = strOf(p.resolution);
      return `resolved: ${RESOLUTION_LABEL[res as IssueResolution] || res || 'done'}`;
    }
    case 'line_cancelled':
      return 'cancelled a line';
    case 'picked':
      return 'all lines picked, at the desk';
    case 'completed':
      return 'completed';
    case 'cancelled': {
      const reason = strOf(p.reason);
      return reason ? `cancelled: ${reason}` : 'cancelled';
    }
  }
};