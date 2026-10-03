/**
 * Copy for the Home screen, in one map. English until Step 10 translates;
 * nothing outside this map may carry screen copy.
 *
 * Read off the `7 — *` frames (`design/renders/step7/`): caps kickers, the
 * greeting caption, and the row titles. Separators are a comma, never a
 * middle dot (docs/DESIGN.md §3).
 */
export const homeStrings = {
  title: 'Home',
  greetingMorning: 'Good morning',
  greetingAfternoon: 'Good afternoon',
  greetingEvening: 'Good evening',
  live: 'Live',
  syncing: 'Syncing',
  synced: 'Synced',
  tapToRetry: 'Offline, tap to retry',
  stockIn: 'Stock In',
  stockOut: 'Stock Out',
  needsAttention: 'Needs attention',
  today: 'Today',
  racks: 'Racks',
  racksUnit: 'racks',
  onHand: 'On hand',
  moved: 'Moved',
  units: 'units',
  incoming: 'Incoming',
  reserved: 'Reserved',
  recentSheets: 'Recent sheets',
  /** Row titles in the needs-attention card. */
  problems: 'Problems',
  oldest: 'Oldest',
  itemRequests: 'Item requests',
  atDesk: 'At desk',
  waiting: 'Waiting',
  needPicker: 'Need picker',
  /** Empty godown. */
  noRacksYet: 'No racks yet',
  createRack: 'Create rack',
  addItem: 'Add item',
  askPriya: 'Ask Priya',
  /** Caps plural helper — one word, never "1 lines". */
  lines: (n: number) => (n === 1 ? 'line' : 'lines'),
  lineWord: 'line',
} as const;

/** `Good morning, Priya` — first name only, as the frame draws. */
export const greetingFor = (firstName: string, now: Date): string => {
  const h = now.getHours();
  const part =
    h < 12
      ? homeStrings.greetingMorning
      : h < 17
        ? homeStrings.greetingAfternoon
        : homeStrings.greetingEvening;
  return `${part}, ${firstName}`;
};