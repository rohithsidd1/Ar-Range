import React from 'react';
import {Platform} from 'react-native';
import {
  useSafeAreaInsets,
  type EdgeInsets,
} from 'react-native-safe-area-context';

import {space} from '../theme/tokens';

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

/** The colour of the surface a screen draws at the top of the window. */
export type BarSurface = 'light' | 'dark';

/**
 * The status-bar glyph style for a surface: light glyphs over a dark plate,
 * dark glyphs over a light one. The same names and values react-native-screens
 * uses, so a screen's Android declaration and its iOS `statusBarStyle` are the
 * same answer reached through two owners — `navigation.ts` reads the palette,
 * `systemBars.tsx` reads the screen's surface, and both land here.
 */
export const statusBarStyleForSurface = (
  surface: BarSurface,
): 'light' | 'dark' => (surface === 'dark' ? 'light' : 'dark');

/**
 * The style prop `<SystemBars>` takes, which names the *background*: a dark bar
 * wants light glyphs and vice versa, so it is the same mapping read the other
 * way round.
 */
export const systemBarStyleForSurface = (surface: BarSurface): 'light' | 'dark' =>
  statusBarStyleForSurface(surface);

/**
 * Thin wrapper over `react-native-edge-to-edge`'s `SystemBars`, for the
 * surface the focused screen declares (see `systemBars.tsx` — the window flag
 * is app-wide, so the declaration is per screen and the application is
 * single). Android 15+ draws behind the bars by default and needs the glyph
 * style kept in step with the surface; iOS ignores it.
 */
export const SystemBars: React.FC<{surface: BarSurface}> = ({surface}) => {
  if (Platform.OS !== 'android') return null;
  return React.createElement(
    // Required lazily: the native module is absent in tests and on iOS.
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    require('react-native-edge-to-edge').SystemBars,
    {style: systemBarStyleForSurface(surface)},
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

import {tabBarHeight} from './tabMetrics';

/**
 * Bottom clearance for a scroll/list body on a TAB-VISIBLE screen.
 *
 * The tab bar is a flow sibling (never an overlay), so in theory no inset is
 * needed — but an unbounded scroll body (a ScrollView whose ancestor chain
 * lacks flex: 1) overflows the scene and its last rows render under the bar
 * with no way to reach them (round 3 #4). The flex: 1 chain is the real fix;
 * this clearance is the belt: the last row always clears the 56 pt bar plus
 * the home-indicator / navigation-pill inset, on exactly the screens whose
 * tab bar is showing.
 */
export const tabListClearance = (bottomInset: number): number =>
  Math.max(space.x6, tabBarHeight(bottomInset));

/**
 * The bottom clearance a screen body leaves below its last row.
 *
 * Applied in exactly one place per screen — `Screen`'s trailing spacer for a
 * scrolling body, `BottomBar` for a flow's primary CTA — and never inside a
 * list's own `contentContainerStyle`, because the tab bar is a **flow** sibling
 * of the scene, not an overlay: it cannot cover the last row, so a list that
 * also added its own inset would scroll 56 px of nothing. What the spacer is
 * for is the tab bar being *hidden* on a flow screen, where the scene really
 * does reach the window edge and the home indicator / navigation pill is
 * underneath it.
 *
 * `min` is the floor: on a device with no inset at all (and on Android with
 * gesture navigation off) the row still clears the edge by a grid step.
 */
export const bottomClearance = (
  bottomInset: number,
  min: number = space.x2,
): number => Math.max(bottomInset, min);
