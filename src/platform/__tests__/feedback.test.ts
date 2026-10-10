import fs from 'fs';
import path from 'path';

import {
  ROOT,
  code,
  read,
  walk,
  loadFor,
} from './harness';

/**
 * STEP 11 — FEEDBACK: press, haptics, scroll.
 *
 * A press is iOS's dim or Android's ripple and nothing else, so no screen may
 * decide what one looks like. A haptic lands on the event rather than on the
 * screen: a tab switch, a chip select, a confirm, a wrong rack, a refused
 * assign, a failed save. A list takes the platform's scroll defaults and the
 * palette's refresh colours.
 */

describe('every pressable goes through the press adapter', () => {
  it('has no hand-rolled pressed state in src/ui or src/screens', () => {
    // The dim is iOS's answer and the ripple is Android's, both owned by
    // `press.ts`. A `style={({pressed}) => …}` here is a screen that has
    // decided what a press looks like, which is the one thing it must not do —
    // and `ResolveChoices` was doing it by writing the literal 0.72.
    const offenders = [...walk(path.join(ROOT, 'src', 'ui')), ...walk(path.join(ROOT, 'src', 'screens'))]
      .filter(f => /style=\{\(\{?\s*pressed|\{pressed\}\s*\}\)\s*=>/.test(code(fs.readFileSync(f, 'utf8'))))
      .map(f => path.relative(ROOT, f));
    expect(offenders).toEqual([]);
  });

  it('and no screen writes the press opacity itself', () => {
    const offenders = [...walk(path.join(ROOT, 'src', 'ui')), ...walk(path.join(ROOT, 'src', 'screens'))]
      .filter(f => /opacity:\s*0\.72/.test(code(fs.readFileSync(f, 'utf8'))))
      .map(f => path.relative(ROOT, f));
    expect(offenders).toEqual([]);
  });

  it('still gives Android a bounded ripple and iOS a dim', async () => {
    const ios = await loadFor('ios', 'press');
    const android = await loadFor('android', 'press');
    expect(ios.pressedStyle('card')({pressed: true})).toEqual({opacity: 0.72});
    expect(android.pressedStyle('card')({pressed: true})).toBeNull();
    expect(android.rippleFor('card', '#E6E6E6')).toEqual({
      color: '#E6E6E6',
      borderless: false,
      foreground: false,
    });
  });
});

/* ------------------------------------------------------------------ */
/* Haptics                                                             */
/* ------------------------------------------------------------------ */

describe('haptics land on the events the checklist names', () => {
  const files = walk(path.join(ROOT, 'src')).filter(
    f => !/platform\/haptics\.ts$/.test(f),
  );
  const uses = (needle: string): string[] =>
    files
      .filter(f => new RegExp(needle).test(fs.readFileSync(f, 'utf8')))
      .map(f => path.relative(ROOT, f))
      .sort();

  it('a tab switch selects, and a chip select ticks', () => {
    // Both are discrete changes; both are the platform's `select`/light tap.
    expect(uses("from '(\\./|\\.\\./)*(platform/)?haptics'")).toContain(
      'src/platform/tabbar.tsx',
    );
    const tabbar = read('src', 'platform', 'tabbar.tsx');
    expect(tabbar).toMatch(/select\(\);/);
    expect(tabbar).toMatch(/tapLight\(\);/);

    // `ChipRow` ticks on a real change only, so tapping the chip that is
    // already selected does not buzz. (Step 12 deleted the deprecated `Chip`
    // wrapper, so this is the only chip the app draws.)
    const primitives = read('src', 'ui', 'primitives.tsx');
    expect(primitives).toMatch(/if \(!on\) tapLight\(\);\s*onSelect\(it\.value\);/);
    expect(primitives).not.toContain('Chip: React.FC');
  });

  it('confirm, line done, sheet done and received all succeed', () => {
    // picker line confirm: one success per outcome, error per mismatch
    expect(uses('hapticSuccess')).toEqual(
      expect.arrayContaining([
        'src/screens/picker/ConfirmHandler.ts',
        'src/screens/sheet/useSheetActions.ts',
        'src/screens/stock/flows.ts',
        'src/screens/inbox/ReviewPanel.tsx',
        'src/screens/inbox/ResolvePanel.tsx',
        'src/screens/inbox/InboxScreen.tsx',
      ]),
    );
    // The sheet flow: cancel, assign, take back and receive each land.
    const actions = read('src', 'screens', 'sheet', 'useSheetActions.ts');
    expect(actions.match(/hapticSuccess\(\);/g)?.length ?? 0).toBeGreaterThanOrEqual(
      4,
    );
  });

  it('a wrong rack, a refused assign and a failed save all error', () => {
    // wrong rack: the scan handlers and the picker confirm mismatch
    expect(uses('hapticError')).toEqual(
      expect.arrayContaining([
        'src/screens/picker/ConfirmHandler.ts',
        'src/screens/picker/ScanHandlers.ts',
        'src/screens/sheet/useSheetActions.ts',
        'src/screens/stock/shared.tsx',
        'src/store/useCloudRefresh.ts',
      ]),
    );
    // Refused assign is a banner inside the sheet (`23 — Assign, busy
    // refused`), so the haptic sits next to the banner, not in the store.
    const actions = code(read('src', 'screens', 'sheet', 'useSheetActions.ts'));
    const notices = actions.match(/setNotice\(err\);/g) ?? [];
    const buzzes = actions.match(/hapticError\(\);/g) ?? [];
    expect(notices.length).toBe(buzzes.length);
    // Failed save: the stock flows' one banner funnel.
    const shared = read('src', 'screens', 'stock', 'shared.tsx');
    expect(shared).toMatch(/useFlashBanner[\s\S]*?hapticError\(\);/);
  });

  it('respects the preference at the adapter, never at a call site', () => {
    const haptics = code(read('src', 'platform', 'haptics.ts'));
    // Every entry point checks the flag itself.
    expect(haptics.match(/if \(!enabled\) return;/g)).toHaveLength(4);
    const screens = [...walk(path.join(ROOT, 'src', 'ui')), ...walk(path.join(ROOT, 'src', 'screens'))];
    const offenders = screens.filter(f =>
      /hapticsEnabled\(\)/.test(code(fs.readFileSync(f, 'utf8'))) &&
      !/PickerSettingsScreen|GalleryScreen/.test(f),
    );
    expect(offenders.map(f => path.relative(ROOT, f))).toEqual([]);
    // iOS asks the Taptic Engine; Android vibrates the design's patterns.
    expect(haptics).toMatch(/iosImpact\('impactLight'\)/);
    expect(haptics).toMatch(/iosImpact\('notificationSuccess'\)/);
    expect(haptics).toMatch(/iosImpact\('notificationError'\)/);
    expect(haptics).toMatch(/iosImpact\('selection'\)/);
  });
});

/* ------------------------------------------------------------------ */
/* Scroll                                                              */
/* ------------------------------------------------------------------ */

describe('scroll defaults on every list', () => {
  it('every scroll view in a screen spreads scrollDefaults', () => {
    // The exceptions are deliberate and named: the two stock line editors
    // are forms rather than lists, the two Inbox panels scroll inside the
    // platform sheet (which carries the defaults itself), and the Gallery is
    // the specimen board.
    const EXEMPT = [
      'src/screens/stock/InLineEditor.tsx',
      'src/screens/stock/OutLineEditor.tsx',
      'src/screens/inbox/ResolvePanel.tsx',
      'src/screens/inbox/ReviewPanel.tsx',
      'src/screens/dev/gallery/GalleryScreen.tsx',
    ];
    const offenders = walk(path.join(ROOT, 'src', 'screens'))
      .filter(f => /<ScrollView|<FlatList|<SectionList/.test(fs.readFileSync(f, 'utf8')))
      .filter(f => !/scrollDefaults/.test(fs.readFileSync(f, 'utf8')))
      .map(f => path.relative(ROOT, f))
      .filter(f => !EXEMPT.includes(f))
      .sort();
    expect(offenders).toEqual([]);
    // The sheet is the shell for the two Inbox panels.
    expect(read('src', 'platform', 'sheet.tsx')).toMatch(/\{\.\.\.scrollDefaults\}/);
  });

  it('bounces on iOS and glows on Android, from the same module', async () => {
    const ios = (await loadFor('ios', 'scroll')).scrollDefaults;
    const android = (await loadFor('android', 'scroll')).scrollDefaults;
    expect(ios.bounces).toBe(true);
    expect(ios.overScrollMode).toBe('auto');
    expect(android.bounces).toBe(false);
    expect(android.overScrollMode).toBe('always');
    // Never clip: sheet hosts live inside these scrollers (see scroll.ts).
    expect(android.removeClippedSubviews).toBe(false);
    // iOS must not add the notch a second time — `AppHeader` owns it.
    expect(ios.contentInsetAdjustmentBehavior).toBe('never');
    expect(android.contentInsetAdjustmentBehavior).toBe('never');
  });

  it('tints every refresh control from the palette', () => {
    const offenders = walk(path.join(ROOT, 'src'))
      .filter(f => /<RefreshControl/.test(fs.readFileSync(f, 'utf8')))
      .filter(f => !/refreshControlProps/.test(fs.readFileSync(f, 'utf8')))
      .map(f => path.relative(ROOT, f));
    expect(offenders).toEqual([]);
    const {refreshControlProps} = require('../scroll');
    const props = refreshControlProps({ink: '#111111', paper: '#FFFFFF'} as never, true);
    expect(props).toMatchObject({
      refreshing: true,
      tintColor: '#111111',
      colors: ['#111111'],
      progressBackgroundColor: '#FFFFFF',
    });
    // And no spinner caption: it landed under the stats row on iOS.
    expect(props.title).toBeUndefined();
  });

  it('turns off Android font padding, which pushes baselines off the grid', async () => {
    const android = await loadFor('android', 'scroll');
    const ios = await loadFor('ios', 'scroll');
    expect(android.androidTextMetrics()).toEqual({includeFontPadding: false});
    expect(ios.androidTextMetrics()).toEqual({});
  });
});

/* ------------------------------------------------------------------ */
/* Native config                                                       */
/* ------------------------------------------------------------------ */
