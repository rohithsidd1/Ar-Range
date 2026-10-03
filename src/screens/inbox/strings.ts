/**
 * Copy for the Inbox and its two panels, in one map. English until Step 10.
 * Read off the `24 — *` frames (`design/renders/step8/24-*.png`).
 */
export const inboxStrings = {
  title: 'Inbox',
  live: 'Live',
  synced: 'Synced',
  syncing: 'Syncing…',
  offline: 'Offline · tap to retry',
  /** Tab chips — the frames use one word each, not the route names. */
  problems: 'Problems',
  requests: 'Requests',
  desk: 'Desk',
  recent: 'Recent',
  last7: 'Last 7 days',
  /** Problems. */
  problemTag: 'Problem',
  sheetLine: (number: string, line: number) => `${number} line ${line}`,
  lineDash: '—',
  /** `18 of 144` — the counted-against-asked pair the rows carry. */
  of: (a: number, b: number) =>
    `${a.toLocaleString('en-IN')} of ${b.toLocaleString('en-IN')}`,
  note: 'Note (optional)',
  notePlaceholder: 'Told the picker…',
  units: 'units',
  /** Empty / loading / offline, per tab. */
  noProblems: 'No problems',
  noRequests: 'No requests',
  nothingAtDesk: 'Nothing at desk',
  /** Requests. */
  newTag: 'New',
  perBox: (n: number) => `${n.toLocaleString('en-IN')} per box`,
  approve: 'Approve',
  reject: 'Reject',
  /** Desk. */
  outTag: 'Out',
  atDeskTag: 'At desk',
  picked: 'picked',
  received: 'Received',
  /** Resolve panel. */
  resolveTitle: 'Resolve problem',
  accept: (n: number) => `Accept ${n.toLocaleString('en-IN')}`,
  acceptTakes: (n: number, rack: string) =>
    `Takes ${n.toLocaleString('en-IN')} from ${rack}`,
  acceptWrites: (n: number, rack: string) =>
    `Writes ${n.toLocaleString('en-IN')} onto ${rack}`,
  changeRack: 'Change rack',
  pickRack: 'Pick a rack',
  sendBack: 'Send back',
  countAgain: 'Count again',
  dismissLine: 'Dismiss line',
  nothingMoves: 'Nothing moves',
  fillAfter: (rack: string) => `Fill of ${rack} after this`,
  /** `confirm()` on each choice: the word itself is the title and the ok. */
  resolveAsks: (word: string) => `${word}?`,
  resolveCancel: 'Keep the problem',
  resolveExplains: 'This writes to the sheet and the ledger.',
  retryLine: 'Picker retries the same line.',
  pickAResolution: 'Choose what should happen',
  /** Review panel. */
  approveTitle: 'Approve item',
  name: 'Name',
  code: 'Code',
  perBoxLabel: 'Per box',
  photoAdded: 'Photo added',
  photoFailed: 'Added, but the photo failed',
  photoAdd: 'Add photo',
  rejectTitle: 'Reject request?',
  cancel: 'Cancel',
  rejectReason: 'Reason',
  rejectPlaceholder: 'What should change?',
  rejectCta: 'Reject request',
  rejectBody: (name: string) =>
    `${name} stays out of the catalog. The requester is told why.`,
  /** Recent. */
  recentTitle: 'Recent',
  recentEmpty: 'Nothing in the last 7 days',
  recentApproved: 'Approved',
  recentRejected: 'Rejected',
  recentResolved: (word: string) => `${word} resolved`,
  staff: 'Someone',
  /** Store refusals. */
  notResolved: 'Not resolved',
  notApproved: 'Not approved',
  notRejected: 'Not rejected',
  notReceived: 'Not received',
  /** Permissions. */
  nothingHere: 'Nothing here needs you',
  noDesk: 'You do not hold a desk permission.',
  alreadyDone: 'Already recorded',
  goneLine: 'That line is no longer on this sheet.',
} as const;
