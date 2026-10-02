import React, {useEffect} from 'react';
import {Platform, StatusBar} from 'react-native';
import {
  useSafeAreaInsets,
  type EdgeInsets,
} from 'react-native-safe-area-context';

/**
 * EDGES — safe-area insets, plus the Android navigation bar.
 *
 * Screens used to sprinkle `useSafeAreaInsets()` and, on Android, guess at
 * the navigation bar. `useEdges()` returns one merged object so a bottom bar
 * clears the home indicator and the Android gesture pill identically.
 *
 * `applyEdgeToEdge()` is called once from App. It is a no-op on iOS, where the
 * OS already does this; on Android it opts the activity into drawing behind
 * the system bars, which is what makes the design's hairline-free full-bleed
 * surfaces possible.
 */

/**
 * Drawing *behind* the system bars is a theme decision, not a JS one: the
 * Android theme in `android/app/src/main/res/values/styles.xml` sets the bars
 * transparent and disables contrast enforcement. On Android 15+ it is the
 * platform default. There is nothing for JS to opt into, and older versions of
 * `react-native-edge-to-edge` shipped an `enableEdgeToEdge()` for this — it
 * does not exist in 1.8.x, so calling it would be a silent no-op.
 *
 * What JS *does* own is the bar glyph style, which flips with the theme.
 * That is `setBarStyle`, and `SystemBars` drives it reactively.
 */
const applied = new Set<string>();

export const applyEdgeToEdge = (darkInk: boolean): void => {
  const key = darkInk ? 'dark' : 'light';
  if (applied.has(key)) return;
  applied.add(key);
  StatusBar.setBarStyle(darkInk ? 'dark-content' : 'light-content', true);
};

/**
 * Thin wrapper over `react-native-edge-to-edge`'s `SystemBars`, mapped from
 * the app's own scheme. Android 15+ draws behind the bars by default and
 * needs the glyph style kept in step with the theme; iOS ignores it.
 */
export const SystemBars: React.FC<{scheme: 'light' | 'dark'}> = ({scheme}) => {
  useEffect(() => {
    applyEdgeToEdge(scheme === 'dark');
  }, [scheme]);
  if (Platform.OS !== 'android') return null;
  return React.createElement(
    // Required lazily: the native module is absent in tests and on iOS.
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    require('react-native-edge-to-edge').SystemBars,
    {style: scheme === 'dark' ? 'light' : 'dark'},
  );
};

export interface Edges extends EdgeInsets {
  /** Bottom inset including the Android navigation bar. */
  bottomInset: number;
  /** True once `useEdges` has measured at least once. */
  ready: boolean;
}

/**
 * Safe-area insets merged with the Android navigation-bar inset. Components
 * that sit against the bottom edge (`BottomBar`, `TabBar`, the sheet) should
 * read `bottomInset` rather than `bottom`.
 */
export const useEdges = (): Edges => {
  const insets = useSafeAreaInsets();
  return {
    ...insets,
    bottomInset: Math.max(insets.bottom, 0),
    ready: insets.bottom >= 0,
  };
};
