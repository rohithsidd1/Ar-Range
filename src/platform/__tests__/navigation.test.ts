import fs from 'fs';
import path from 'path';

import {
  ROOT,
  code,
  read,
  walk,
  loadFor,
  withRN,
} from './harness';

/**
 * STEP 11 — NAVIGATION: the edge swipe, and the one back key.
 *
 * iOS's back is the interactive edge swipe, which every stack enables, and a
 * screen that must intercept a leave uses `beforeRemove`. Android's back is a
 * hardware key with a fixed precedence — sheet, then pop, then Home, then exit
 * — and `platform/back.ts` holds that precedence as data so it can be pinned
 * without a device.
 */

describe('iOS navigation — the edge swipe is on every stack', () => {
  it('enables the edge swipe but not its full-screen variant', async () => {
    const {stackScreenOptions, fullBleedScreenOptions} = await loadFor(
      'ios',
      'navigation',
    );
    const palette = {ink: '#111111', ground: '#FFFFFF'} as never;
    for (const options of [stackScreenOptions(palette), fullBleedScreenOptions(palette)]) {
      expect(options.gestureEnabled).toBe(true);
      // Round 3 #5: the full-screen gesture fires on the horizontal
      // component of a vertical scroll and pops the screen mid-scroll —
      // edge swipe only.
      expect(options.fullScreenGestureEnabled).toBe(false);
      // iOS keeps UIKit's own push animation; the app only overrides screens
      // that own the whole window.
      expect(options.animation).toBe('default');
      expect(options.headerShown).toBe(false);
    }
  });

  it('omits the gesture on Android, which has no equivalent', async () => {
    const {stackScreenOptions} = await loadFor('android', 'navigation');
    const options = stackScreenOptions({ink: '#111111', ground: '#FFFFFF'} as never);
    // Not `false`: the key is absent, because `false` is a promise about a
    // gesture that does not exist on this platform.
    expect(options.gestureEnabled).toBe(false);
    expect(options.fullScreenGestureEnabled).toBe(false);
    expect(options.animation).toBe('slide_from_right');
  });

  it('never gives a screen a status-bar background colour', async () => {
    // Android draws edge to edge, so the bar is transparent and a background
    // colour would paint over the app's own surface.
    const {stackScreenOptions} = await loadFor('android', 'navigation');
    const options = stackScreenOptions({ink: '#111111'} as never);
    expect(options.statusBarBackgroundColor).toBeUndefined();
  });

  it('keeps the status-bar style derived from the palette', async () => {
    const nav = code(read('src', 'platform', 'navigation.ts'));
    expect(nav).toMatch(/statusBarStyle:\s*statusBarStyleFor\(c\)/);
  });
});

/* ------------------------------------------------------------------ */
/* Android back — one key, four meanings                               */
/* ------------------------------------------------------------------ */

describe('resolveBack — the precedence, as data', () => {
  const {resolveBack} = require('../back');
  const {HOME_TAB} = require('../back');

  it('closes a sheet before anything else happens', () => {
    // The sheet is above the navigator and is not in its history, so a press
    // that popped the screen would throw the sheet's answer away.
    expect(
      resolveBack({sheetOpen: true, tab: 'SheetsTab', canGoBack: true}),
    ).toBe('close-sheet');
    expect(
      resolveBack({sheetOpen: true, tab: HOME_TAB, canGoBack: false}),
    ).toBe('close-sheet');
  });

  it('lets the platform pop whenever the stack has somewhere to go', () => {
    expect(resolveBack({tab: 'SheetsTab', canGoBack: true})).toBe('default');
    expect(resolveBack({tab: HOME_TAB, canGoBack: true})).toBe('default');
    // The picker shell has no tab at all.
    expect(resolveBack({canGoBack: true})).toBe('default');
  });

  it('goes to the Home tab at a tab root rather than walking through the app', () => {
    expect(resolveBack({tab: 'StockTab', canGoBack: false})).toBe('home-tab');
    expect(resolveBack({tab: 'MoreTab', canGoBack: false})).toBe('home-tab');
  });

  it('exits only on Home, at the root', () => {
    expect(resolveBack({tab: HOME_TAB, canGoBack: false})).toBe('exit');
    expect(resolveBack({canGoBack: false})).toBe('exit');
  });

  it('honours a home tab other than Home, without a branch at the call site', () => {
    expect(resolveBack({tab: 'SheetsTab', homeTab: 'SheetsTab'})).toBe('exit');
  });
});

describe('backContextFrom — reading a navigation tree', () => {
  const {backContextFrom} = require('../back');

  /** The staff shell: Tabs at the root with the Sheets tab focused. */
  const tabsTree = (tabIndex: number, extra?: object) => ({
    index: 0,
    routes: [
      {
        name: 'Tabs',
        state: {
          index: tabIndex,
          routes: [{name: 'HomeTab'}, {name: 'SheetsTab'}, {name: 'InboxTab'}],
        },
      },
      ...(extra ? [extra] : []),
    ],
  });

  it('reads the active tab out of Tabs, with nothing to pop', () => {
    // Round 4: tabs hold no history, so the root index at Tabs means the
    // stack cannot pop — back switches tab or exits.
    expect(backContextFrom(tabsTree(1), {shell: 'tabs'})).toEqual({
      tab: 'SheetsTab',
      canGoBack: false,
      homeTab: 'HomeTab',
    });
    expect(backContextFrom(tabsTree(0), {shell: 'tabs'})).toEqual({
      tab: 'HomeTab',
      canGoBack: false,
      homeTab: 'HomeTab',
    });
  });

  it('pops a detail pushed above Tabs, whatever the tab is', () => {
    const tree = {
      index: 1,
      routes: [
        {
          name: 'Tabs',
          state: {index: 1, routes: [{name: 'HomeTab'}, {name: 'SheetsTab'}]},
        },
        {name: 'SheetDetail'},
      ],
    };
    expect(backContextFrom(tree, {shell: 'tabs'})).toEqual({
      tab: undefined,
      canGoBack: true,
      homeTab: 'HomeTab',
    });
  });

  it('never mistakes a tab index for back history', () => {
    // The tab navigator's own index names the active tab; it is not a stack.
    const ctx = backContextFrom(tabsTree(2), {shell: 'tabs'});
    expect(ctx.canGoBack).toBe(false);
    expect(require('../back').resolveBack(ctx)).toBe('home-tab');
  });

  it('answers for itself in a bare stack', () => {
    expect(
      backContextFrom(
        {index: 1, routes: [{name: 'PickerHome'}, {name: 'PickerLine'}]},
        {shell: 'stack'},
      ),
    ).toEqual({tab: undefined, canGoBack: true, homeTab: 'HomeTab'});
  });

  it('never mistakes a stack root for a tab', () => {
    // The picker shell's focused route is a screen, not a tab: naming it a tab
    // would send back to a route the stack does not have.
    const ctx = backContextFrom(
      {index: 0, routes: [{name: 'PickerHome'}]},
      {shell: 'stack'},
    );
    expect(ctx.tab).toBeUndefined();
    expect(require('../back').resolveBack(ctx)).toBe('exit');
  });

  it('survives a tree that has not navigated yet', () => {
    expect(backContextFrom(undefined, {shell: 'tabs'})).toEqual({
      tab: undefined,
      canGoBack: false,
      homeTab: 'HomeTab',
    });
    expect(backContextFrom({}, {shell: 'tabs'}).canGoBack).toBe(false);
  });
});

describe('registerBackHandler — Android only, and it unsubscribes', () => {
  it('subscribes through BackHandler on Android and returns an unsubscriber', () => {
    withRN('android', 'back', (back, rn) => {
      const remove = jest.fn();
      rn.BackHandler.addEventListener.mockReturnValue({remove});
      const off = back.registerBackHandler(() => true);
      const calls = rn.BackHandler.addEventListener.mock.calls[0];
      expect(calls[0]).toBe('hardwareBackPress');
      expect(typeof calls[1]).toBe('function');
      off();
      expect(remove).toHaveBeenCalled();
    });
  });

  it('does nothing on iOS, which has no back key', async () => {
    const back = await loadFor('ios', 'back');
    const rn = require('react-native');
    const off = back.registerBackHandler(() => true);
    expect(rn.BackHandler.addEventListener).not.toHaveBeenCalled();
    // And the unsubscriber is still a function, so a caller needs no branch.
    expect(typeof off).toBe('function');
    expect(off()).toBeUndefined();
  });

  it('leaves the app on Android and reports that it consumed nothing on iOS', () => {
    withRN('android', 'back', (android, rn) => {
      expect(android.exitApp()).toBe(true);
      expect(rn.BackHandler.exitApp).toHaveBeenCalled();
    });
    withRN('ios', 'back', (ios, rn) => {
      expect(ios.exitApp()).toBe(false);
      expect(rn.BackHandler.exitApp).not.toHaveBeenCalled();
    });
  });
});

describe('the sheet closes on back, and the screen behind it survives', () => {
  const sheet = code(read('src', 'platform', 'sheet.tsx'));

  it('lets the native sheet consume the press while presented', () => {
    // Round 4: TrueSheet owns scrim / drag / back dismissal (`dismissible`)
    // and reports through `onDismiss`, so the JS side registers no handler
    // of its own — one owner, no double dismiss.
    expect(sheet).toMatch(/dismissible/);
    // `onDismiss` is the local wrapper: it clears the ready flag and reports a
    // NATIVE dismissal as `onClose`, while recognising (and swallowing) the
    // echo of a declarative `visible: false` so one tap cannot close twice.
    // Both halves are executed in `platform/__tests__/sheet.test.tsx`.
    expect(sheet).toMatch(/onDismiss=\{onDismiss\}/);
    expect(sheet).toMatch(/const onDismiss = useCallback/);
    expect(sheet).toMatch(/if \(closingRef\.current\) \{[\s\S]*?return;[\s\S]*?onClose\(\);/);
    expect(sheet).not.toMatch(/registerBackHandler/);
    expect(sheet).not.toMatch(/BackHandler\.addEventListener/);
    expect(sheet).not.toMatch(/import \{[^}]*\bBackHandler\b/);
  });

  it('has no direct BackHandler anywhere else in the app', () => {
    const offenders = ['src', 'App.tsx']
      .flatMap(rel =>
        rel === 'App.tsx'
          ? [path.join(ROOT, 'App.tsx')]
          : walk(path.join(ROOT, 'src')),
      )
      .filter(f =>
        /BackHandler\.(addEventListener|exitApp)/.test(
          code(fs.readFileSync(f, 'utf8')),
        ),
      )
      .filter(f => !/src[\\/]platform[\\/]/.test(f))
      .map(f => path.relative(ROOT, f));
    expect(offenders).toEqual([]);
  });

  it('lets the picker line step back before it leaves, on both platforms', () => {
    const line = read('src', 'screens', 'picker', 'PickerLineScreen.tsx');
    // `beforeRemove` is the one hook iOS's edge swipe and Android's key share,
    // so the three steps walk back the same way on both.
    expect(line).toMatch(/navigation\.addListener\('beforeRemove'/);
    expect(line).toMatch(/e\.preventDefault\(\)/);
    expect(line).toMatch(/setStep\(s === 3 \? 2 : 1\)/);
  });

  it('mounts one root back handler, in the shell that is showing', () => {
    const app = code(read('App.tsx'));
    expect(app).toMatch(
      /useRootBack\(rootNav as unknown as BackRef, \{shell: isPickerOnly\(me\) \? 'stack' : 'tabs'\}\);/,
    );
    // The ref is what lets one handler serve both shells.
    expect(app).toMatch(/createNavigationContainerRef\(\)/);
    expect(app).toMatch(/ref=\{rootNav\}/);
  });

  it('keeps predictive back OFF in the manifest', () => {
    // With it on, the system consumed the press without consulting the JS
    // BackHandler and without popping the native stack — back on any pushed
    // screen finished the activity instead of returning to the previous
    // screen. Off, the press routes through the handlers and `false` pops.
    const manifest = read('android', 'app', 'src', 'main', 'AndroidManifest.xml');
    expect(manifest).toContain('android:enableOnBackInvokedCallback="false"');
  });
});

/* ------------------------------------------------------------------ */
/* Status bar and system bars                                          */
/* ------------------------------------------------------------------ */
