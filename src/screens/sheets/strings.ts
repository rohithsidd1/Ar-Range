/**
 * Copy for the Sheets board, in one map. English until Step 10 translates.
 * Read off `22 — *` (`design/renders/step7/22-*.png`).
 */
export const sheetsStrings = {
  title: 'Sheets',
  search: 'Sheet, item or picker',
  live: 'Live',
  syncing: 'Syncing',
  offline: 'Offline, tap to retry',
  /** Filter chips, in frame order. */
  all: 'All',
  in: 'In',
  out: 'Out',
  mine: 'Mine',
  needPicker: 'Need picker',
  atDesk: 'At desk',
  /** Free pickers strip. */
  freePickers: 'Free pickers',
  freeTag: 'FREE',
  noPickers: 'No pickers yet',
  /** Sections, in frame order. */
  drafts: 'Drafts',
  needsPicker: 'Needs picker',
  inProgress: 'In progress',
  desk: 'At desk',
  doneToday: 'Done today',
  /** Terminal sections: every loaded sheet is categorised (round 3 #9). */
  done: 'Done',
  cancelled: 'Cancelled',
  /** The header plus button's sheet. */
  newSheet: 'New sheet',
  stockIn: 'Stock In',
  stockOut: 'Stock Out',
  /** Empty and offline states. */
  emptyTitle: 'No sheets yet',
  emptyBody: 'Start one from Stock In or Stock Out.',
  noMatchTitle: 'No sheets match',
  noMatchBody: 'Try another filter, or clear the search.',
  notSynced: 'Not synced yet',
  synced: 'Synced',
  units: 'units',
  lines: (n: number) => (n === 1 ? 'line' : 'lines'),
  draftTag: 'Draft',
  problemTag: 'Problem',
  staleTag: 'Stale',
} as const;

/** Status word + tone for the tag beside each sheet number. */
export const STATUS_WORD: Record<string, string> = {
  draft: 'Draft',
  open: 'Needs picker',
  assigned: 'Assigned',
  in_progress: 'In progress',
  picked: 'At desk',
  completed: 'Done',
  cancelled: 'Cancelled',
};