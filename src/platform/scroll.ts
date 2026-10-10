import {Platform, type RefreshControlProps, type ScrollViewProps} from 'react-native';

import type {Colors} from '../theme';

/**
 * SCROLL — the platform's scroll and pull-to-refresh defaults.
 *
 * iOS bounces and over-scrolls; Android clips, which is what makes a long list
 * feel right there.
 */

export const scrollDefaults = {
  /** iOS: rubber-band past the ends. Android: never. */
  bounces: Platform.OS === 'ios',
  /** Android: free over-scroll. iOS: honour the system setting. */
  overScrollMode: (Platform.OS === 'android' ? 'always' : 'auto') as
    | 'always'
    | 'auto'
    | 'never',
  /**
   * iOS only, and the value matters: **never**.
   *
   * `'automatic'` makes UIKit start the scroll content below the safe area.
   * Our content already starts at the top of the window — `AppHeader` is the
   * first child of the scroll and it pads itself by `insets.top` — so
   * `'automatic'` applied the notch inset a *second* time, dropping the whole
   * screen by one inset height on iOS while Android looked correct. The app
   * owns both edges explicitly: the top by `AppHeader`, the bottom by
   * `TabBar` / `BottomBar` reading `bottomInset`.
   */
  contentInsetAdjustmentBehavior: 'never' as const,
  /**
   * Never clip, on either platform.
   *
   * `removeClippedSubviews` detaches off-screen children of a scroll view —
   * and every `BottomSheet` in the app lives INSIDE one (Screen's body, and
   * the screens that draw their own scroll). TrueSheet's native host is an
   * off-screen view by design (`absolute, left: -9999`), so on Android the
   * scroller detached it: `onAttachedToWindow` never fired, the native
   * `onMount` never reached JS, and every `present()` queued forever — no
   * sheet opened anywhere, in any role, with zero errors logged. iOS was
   * unaffected (`false` there), which is why this looked Android-only.
   *
   * Do not turn this back on per-platform: correctness (sheets open) beats
   * the detach optimisation, and iOS ships `false` with the same content.
   */
  removeClippedSubviews: false,
  showsVerticalScrollIndicator: false,
} as const;

export type ScrollDefaults = typeof scrollDefaults;

/** Spread onto any `ScrollView` or `FlatList`. */
export const scrollProps = (): ScrollViewProps => ({...scrollDefaults});

/**
 * Pull-to-refresh, tinted to the design: an ink spinner on white.
 * `refreshing` is passed in rather than held here, so this stays a pure
 * props factory with no state of its own.
 *
 * No `title`. Every `RefreshControl` in the app used to pass one — the same
 * line of stale copy, "Release for live stock", thirteen times — which put a
 * sentence under the stats row on every list screen, on iOS only, where it is
 * the spinner's own caption. The spinner needs no caption; if it ever needs
 * one again it belongs to the screen that pulls, not to this factory.
 */
export const refreshControlProps = (
  c: Colors,
  refreshing = false,
): RefreshControlProps => ({
  refreshing,
  tintColor: c.ink,
  colors: [c.ink],
  progressBackgroundColor: c.paper,
});

/**
 * Android adds font padding to every `Text`, which pushes baselines off the
 * grid the design is built on. iOS does not have the property at all.
 *
 * Spread onto a `TextStyle`: `{...androidTextMetrics()}`.
 */
export const androidTextMetrics = (): {includeFontPadding?: boolean} =>
  Platform.OS === 'android' ? {includeFontPadding: false} : {};
