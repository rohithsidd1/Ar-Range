// Idempotent-success detection. When a screen re-submits an action that the
// server already recorded (double-tap, retry after a lost response, stale
// screen), the RPC raises a specific error. Treat that as success instead of
// showing an error banner.

const PATTERNS: RegExp[] = [
  /^line already (done|cancelled)/,
  /^already raised/,
  /^nothing to receive/,
  /^sheet is already (completed|cancelled|picked)/,
  /^request already (approved|rejected)/,
];

const ASSIGNED = /^already assigned to (.+)$/;

export const isAlreadyDone = (
  msg: string | null | undefined,
  chosenName?: string | null,
): boolean => {
  if (!msg) {
    return false;
  }
  const m = msg.toLowerCase();
  if (PATTERNS.some(p => p.test(m))) {
    return true;
  }
  const match = ASSIGNED.exec(m);
  if (match && chosenName) {
    return match[1].trim().toLowerCase() === chosenName.trim().toLowerCase();
  }
  return false;
};
