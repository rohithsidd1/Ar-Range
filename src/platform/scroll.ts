import {Platform, type RefreshControlProps, type ScrollViewProps} from 'react-native';

import type {Colors} from '../theme';

/**
 * SCROLL — the platform's scroll and pull-to-refresh defaults.
 *
 * iOS bounces and lets the system inset the content under the notch. Android
 * over-scrolls and clips, which is what makes a long list feel right there.
 */

export const scrollDefaults = {
  /** iOS: rubber-band past the ends. Android: never. */
  bounces: Platform.OS === 'ios',
  /** Android: free over-scroll. iOS: honour the system setting. */
  overScrollMode: (Platform.OS === 'android' ? 'always' : 'auto') as
    | 'always'
    | 'auto'
    | 'never',
  /** iOS: keep content clear of the notch and home indicator. */
  contentInsetAdjustmentBehavior: (Platform.OS === 'ios'
    ? 'automatic'
    : 'never') as 'automatic' | 'never',
  /** Android clips off-screen children; iOS does not need to. */
  removeClippedSubviews: Platform.OS === 'android',
  showsVerticalScrollIndicator: false,
} as const;

export type ScrollDefaults = typeof scrollDefaults;

/** Spread onto any `ScrollView` or `FlatList`. */
export const scrollProps = (): ScrollViewProps => ({...scrollDefaults});

/**
 * Pull-to-refresh, tinted to the design: an ink spinner on white.
 * `titleColor` is the secondary text colour for the iOS spinner label.
 *
 * `refreshing` is passed in rather than held here, so this stays a pure
 * props factory with no state of its own.
 */
export const refreshControlProps = (
  c: Colors,
  refreshing = false,
): RefreshControlProps => ({
  refreshing,
  tintColor: c.ink,
  colors: [c.ink],
  progressBackgroundColor: c.paper,
  title: 'Release for live stock',
  titleColor: c.n700,
});

/**
 * Android adds font padding to every `Text`, which pushes baselines off the
 * grid the design is built on. iOS does not have the property at all.
 *
 * Spread onto a `TextStyle`: `{...androidTextMetrics()}`.
 */
export const androidTextMetrics = (): {includeFontPadding?: boolean} =>
  Platform.OS === 'android' ? {includeFontPadding: false} : {};
