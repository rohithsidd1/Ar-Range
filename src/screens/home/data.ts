import {clockLabel} from '../../store/AppStore';
import type {AppStore as FullStore} from '../../store/types';
import type {Go} from '../../navigation/go';
import type {Sheet} from '../../store/types';
import type {PillTone} from '../../theme/tokens';
import type {Attention} from './parts';
import {sharedTr} from '../../i18n/langStore';

/**
 * `useAppData()` hands back the store without the UI-only fields (banner,
 * actionSheet, toast); the selectors below read none of them.
 */
export type AppStore = Omit<FullStore, 'banner' | 'actionSheet' | 'toast'>;

/**
 * HOME data — the selectors the `7 — *` frames describe, kept out of the
 * screen so the layout can be read on its own. Permissions are unchanged:
 * each row is gated on the same permission the old Home used.
 */

/** A sheet as the recent-sheets card needs it. */
export type Recent = {
  id: string;
  number: string;
  who: string;
  count: number;
  units: number;
  sheet: Sheet;
};

const minsSince = (iso: string | null, now = Date.now()): number | null => {
  if (!iso) return null;
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return null;
  return Math.max(0, Math.round((now - t) / 60000));
};

/**
 * Needs attention, in frame order: Problems, Item requests, Rack requests,
 * At desk, Need picker. Each is omitted when its count is zero, which is what
 * makes the whole card disappear.
 */
export const buildAttention = (app: AppStore, go: Go, t: typeof sharedTr): Attention[] => {
  const out: Attention[] = [];
  const now = Date.now();

  if (app.can('resolve_issue')) {
    const issues = app.openIssues();
    if (issues.length > 0) {
      const oldest = issues
        .map(i => new Date(i.createdAt).getTime())
        .filter(Number.isFinite)
        .sort((a, b) => a - b)[0];
      out.push({
        key: 'problems',
        icon: 'circle-alert',
         title: t('homeProblems'),
        caption: oldest
           ? `${t('homeOldest')} ${clockLabel(oldest)}`
          : '',
        count: issues.length,
        tone: 'red',
        go: () => go('Inbox', {tab: 'problems'}),
      });
    }
  }

  if (app.can('approve_catalog')) {
    const reqs = app.pendingRequests();
    if (reqs.length > 0) {
      out.push({
        key: 'requests',
        icon: 'tag',
         title: t('homeItemRequests'),
        caption: '',
        count: reqs.length,
        tone: 'blue',
        go: () => go('Inbox', {tab: 'requests'}),
      });
    }
  }

  if (app.can('allocate_rack')) {
    const rackReqs = app.pendingRackRequests();
    if (rackReqs.length > 0) {
      out.push({
        key: 'rackrequests',
        icon: 'warehouse',
         title: t('homeRackRequestsWaiting'),
        caption: '',
        count: rackReqs.length,
        tone: 'blue',
        go: () => go('Inbox', {tab: 'racks'}),
      });
    }
  }

  if (app.can('create_sheet') || app.can('resolve_issue')) {
    const deskItems = [...app.awaitingDesk(), ...app.heldItems()];
    if (deskItems.length > 0) {
      out.push({
        key: 'backlog',
        icon: 'package',
        title: t('homeBacklogFmt', {n: deskItems.length}),
        caption: '',
        count: deskItems.length,
        tone: 'amber',
        go: () => go('Backlog'),
      });
    }
  }

  if (app.can('confirm_receipt')) {
    const desk = app.sheets.filter(
      sh => sh.type === 'out' && sh.status === 'picked',
    );
    if (desk.length > 0) {
      const oldest = desk
        .map(sh => minsSince(sh.pickedAt, now))
        .filter((n): n is number => n != null)
        .sort((a, b) => a - b)[0];
      out.push({
        key: 'desk',
        icon: 'shopping-cart',
         title: t('homeAtDesk'),
         caption: oldest == null ? '' : t('homeWaitingFmt', {waiting: t('homeWaiting'), n: oldest}),
        count: desk.length,
        tone: 'amber',
        go: () => go('Inbox', {tab: 'desk'}),
      });
    }
  }

  if (app.can('assign_sheet')) {
    const unassigned = app.sheets.filter(sh => sh.status === 'open');
    if (unassigned.length > 0) {
      out.push({
        key: 'needpicker',
        icon: 'user',
         title: t('homeNeedPicker'),
        caption: '',
        count: unassigned.length,
        tone: 'amber',
        go: () => go('Sheets'),
      });
    }
  }

  return out;
};

/** The newest sheets of any status, as the RECENT SHEETS cards draw them. */
export const buildRecent = (app: AppStore, max: number): Recent[] =>
  [...app.activeSheets(), ...app.recentSheets()]
    .slice()
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, max)
    .map(sh => {
      const d = app.derived(sh);
      return {
        id: sh.id,
        number: sh.number,
        who: sh.assignedToName || sh.createdByName,
        count: d.totalLines,
        units: d.totalUnits,
        sheet: sh,
      };
    });

/** Direction tag first, then the status word, then PROBLEM / STALE. */
export const sheetTags = (r: Recent, t: typeof sharedTr): Array<{text: string; tone: PillTone}> => {
  const sh = r.sheet;
  const tags: Array<{text: string; tone: PillTone}> = [
     {text: t(sh.type === 'out' ? 'homeTagOut' : 'homeTagIn'), tone: sh.type === 'out' ? 'out' : 'in'},
  ];
   tags.push({text: statusWord(sh.status, t), tone: statusTone(sh.status)});
  return tags;
};

export const statusWord = (status: Sheet['status'], t: typeof sharedTr): string => {
  switch (status) {
    case 'in_progress':
       return t('homeStatusInProgress');
    case 'picked':
       return t('homeAtDesk');
    case 'assigned':
       return t('homeStatusAssigned');
    case 'completed':
       return t('homeStatusDone');
    case 'cancelled':
       return t('homeStatusCancelled');
    case 'open':
       return t('homeNeedPicker');
    default:
       return t('homeStatusDraft');
  }
};

export const statusTone = (status: Sheet['status']): PillTone => {
  switch (status) {
    case 'picked':
      return 'warn';
    case 'in_progress':
    case 'assigned':
      return 'in';
    case 'completed':
      return 'ok';
    case 'cancelled':
      return 'bad';
    case 'open':
      return 'warn';
    default:
      return 'neutral';
  }
};
