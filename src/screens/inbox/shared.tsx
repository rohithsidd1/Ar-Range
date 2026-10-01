import {clockLabel} from '../../store/AppStore';
import type {IssueKind, IssueResolution} from '../../store/types';
import type {PillTone} from '../../theme/tokens';

export type Tab = 'problems' | 'requests' | 'desk';

export const KIND_LABEL: Record<IssueKind, string> = {
  rack_full: 'Rack full',
  short_stock: 'Short stock',
  wrong_item: 'Wrong item',
  damaged: 'Damaged',
  other: 'Other',
};

export const RES_LABEL: Record<IssueResolution, string> = {
  accepted_count: 'Accepted count',
  rack_changed: 'Rack changed',
  sent_back: 'Sent back',
  dismissed: 'Dismissed',
};

export const FILL_LABELS = ['Empty', 'Low', 'Half', 'High', 'Full'];

export const atTime = (iso: string | null): string => {
  if (iso == null) return '';
  const ms = new Date(iso).getTime();
  if (!Number.isFinite(ms)) return '';
  return clockLabel(ms);
};

export const userNameOf = (
  app: ReturnType<
    typeof import('../../store/AppStore').useAppData
  >,
  id: string | null,
) => (id != null && app.users.find(u => u.id === id)?.name) || 'Someone';

export const kindTone = (): PillTone => 'bad';