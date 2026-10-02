import React from 'react';
import {Platform} from 'react-native';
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
 * platform default. Older `react-native-edge-to-edge` versions shipped an
 * `enableEdgeToEdge()` for this; 1.8.x does not, so calling it would be a
 * silent no-op. `SystemBars` below is what the library actually provides.
 *
 * THE STATUS BAR HAS EXACTLY ONE OWNER, and it is not this module.
 *
 * RN core's `StatusBar.setBarStyle` asserts unless
 * `UIViewControllerBasedStatusBarAppearance` is NO. react-native-screens'
 * `RNSScreenWindowTraits` asserts unless it is YES. They are mutually
 * exclusive, so using both guarantees one of the two crashes.
 *
 * We go with YES, because the native stack gives per-screen control
 * (`statusBarStyle` on a Stack.Screen), which the FindScan screen needs over
 * its dark camera plate. So: status-bar appearance is set only by screen
 * options — see `navigation.ts`. Do not add `StatusBar.setBarStyle`, and do
 * not render a `<StatusBar barStyle>` component, anywhere in this app.
 */
export const STATUS_BAR_OWNER = 'react-native-screens';

/**
 * Thin wrapper over `react-native-edge-to-edge`'s `SystemBars`, mapped from
 * the app's own scheme. Android 15+ draws behind the bars by default and
 * needs the glyph style kept in step with the theme; iOS ignores it.
 */
export const SystemBars: React.FC<{scheme: 'light' | 'dark'}> = ({scheme}) => {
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
