import fs from 'fs';
import path from 'path';

/**
 * FIX LOOP ROUND 1, #4 — every live screen's sync resolves or goes offline.
 *
 * `refreshSheets` used to never touch `cloudBusy`, so the header sync line
 * and every `refreshing={live.busy}` pull control had no busy bit to clear on
 * the sheets path; `useLiveReload.onReload` had no timeout, so a lost
 * response hung the pull. Both are pinned here as source: the store clears
 * its busy flag in a `finally`, and the reload races a 15 s timeout.
 */

const store = fs.readFileSync(
  path.join(__dirname, '..', 'AppStore.tsx'),
  'utf8',
);
const reload = fs.readFileSync(
  path.join(__dirname, '..', 'useCloudRefresh.ts'),
  'utf8',
);

describe('round 1 #4 — sheets refresh drives the sync bit', () => {
  it('clears cloudBusy in a finally on the sheets path too', () => {
    const block = store.slice(store.indexOf('const refreshSheets'));
    expect(block).toMatch(/setCloudBusy\(true\)/);
    expect(block).toMatch(/finally \{[\s\S]*?setCloudBusy\(false\)/);
    expect(block).toMatch(/setCloudError\(loaded\.error\)/);
  });

  it('races every pull-to-refresh against a 15 s timeout', () => {
    expect(reload).toMatch(/15000/);
    expect(reload).toMatch(/Promise\.race/);
  });
});
