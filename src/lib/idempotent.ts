// Repeat-success is a protocol decision: inspect the server code and JSON
// details, never a translated display string.

export type IdempotentError = {
  code?: string | null;
  params?: {name?: string | number | null};
};

const DONE_CODES = new Set([
  'LINE_ALREADY_DONE',
  'ALREADY_RAISED',
  'NOTHING_TO_RECEIVE',
  'SHEET_ALREADY_TERMINAL',
  'REQUEST_ALREADY_REVIEWED',
]);

export const isAlreadyDone = (
  error: IdempotentError | string | null | undefined,
  chosenName?: string | null,
): boolean => {
  if (!error || typeof error === 'string' || !error.code) return false;
  if (error.code === 'ALREADY_ASSIGNED') {
    return typeof error.params?.name === 'string' && !!chosenName &&
      error.params.name.trim().toLowerCase() === chosenName.trim().toLowerCase();
  }
  return DONE_CODES.has(error.code);
};

export const isAlreadyDoneCode = isAlreadyDone;
