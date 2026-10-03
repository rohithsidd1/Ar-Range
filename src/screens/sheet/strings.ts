/**
 * Copy for the sheet detail screen and its sheets, in one map. English
 * until Step 10. Read off the `23 — *` frames
 * (`design/renders/step7/23-*.png`).
 */
export const detailStrings = {
  lines: 'Lines',
  timeline: 'Timeline',
  noLines: 'No lines yet',
  /** Bottom-bar actions: verb and object, sentence case as drawn. */
  continue: 'Continue',
  addLines: 'Add lines',
  assignPicker: 'Assign picker',
  reassign: 'Reassign',
  takeBack: 'Take back',
  cancel: 'Cancel',
  received: 'Received',
  /** Assign sheet. */
  assignTitle: (n: string) => `Assign ${n}`,
  busyTag: 'BUSY',
  freeTag: 'FREE',
  problems: 'Problems',
  problemTag: 'Problem',
  onSheet: (n: string) => `On ${n}`,
  isBusy: (name: string) => `${name} is busy`,
  assignCta: (name: string) => `Assign ${name}`,
  noPickers: 'No pickers yet',
  /** Cancel sheet. */
  cancelTitle: (n: string) => `Cancel ${n}`,
  reason: 'Reason',
  reasonPlaceholder: 'What went wrong?',
  required: 'Required',
  releases: 'Releases',
  keep: 'Keep',
  cancelSheet: 'Cancel sheet',
  /** Blocked-cancel banner. */
  cannotCancel: 'Cannot cancel',
  units: 'units',
  confirm: 'Confirm',
  /** Line captions. */
  counted: 'Counted',
  movedTo: 'Moved to',
  linePending: 'Pending',
  lineDone: 'Done',
  lineProblem: 'Problem',
  lineCancelled: 'Cancelled',
  /** Header meta. */
  since: 'since',
  picked: 'picked',
  notFoundTitle: 'Sheet not found',
  notFoundBody: 'It is not visible to you, or it was never created.',
} as const;

/** The header's meta line — who holds the sheet, and since when. */
export const holderSince = (
  name: string | null,
  iso: string | null,
  atTime: (v: string | null) => string,
  sinceWord: string,
): string => {
  if (!name) return '';
  const when = atTime(iso);
  return when ? `${name}, ${sinceWord} ${when}` : name;
};