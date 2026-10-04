import {Platform} from 'react-native';
import {getFocusedRouteNameFromRoute} from '@react-navigation/native';
import type {BottomTabNavigationOptions} from '@react-navigation/bottom-tabs';
import type {NativeStackNavigationOptions} from '@react-navigation/native-stack';

import type {Colors} from '../theme';
import {FLOW_ROUTES} from '../navigation/types';

/**
 * NAVIGATION — screen options for both platforms, in one place.
 *
 * The design draws its own headers, so every screen is headerless. The only
 * per-OS differences are the transition and the gesture, because those are
 * platform conventions the design does not override.
 */

/**
 * The status-bar glyph style for a palette: dark glyphs on a light surface,
 * light glyphs on a dark one.
 *
 * This is the ONLY place the status-bar appearance is decided. It reaches the
 * OS through react-native-screens, which requires
 * `UIViewControllerBasedStatusBarAppearance = YES` in Info.plist. RN core's
 * `StatusBar` component would require NO and is therefore not used — see
 * `edges.ts`.
 */
export const statusBarStyleFor = (c: Colors): 'light' | 'dark' =>
  isLight(c.ink) ? 'light' : 'dark';

/** Perceived lightness, used only to pick the status-bar glyph colour. */
const isLight = (hex: string): boolean => {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 140;
};

const base = (c: Colors, statusBarHidden: boolean): NativeStackNavigationOptions => ({
  // We draw the header; the navigator must not.
  headerShown: false,
  // iOS keeps the edge back swipe; the full-screen variant also fires on
  // the horizontal component of a vertical scroll and pops the screen
  // mid-scroll, so it stays off (edge swipe only).
  gestureEnabled: Platform.OS === 'ios',
  fullScreenGestureEnabled: false,
  animation: Platform.OS === 'ios' ? 'default' : 'slide_from_right',
  animationDuration: Platform.OS === 'ios' ? 320 : 260,
  statusBarHidden,
  statusBarStyle: statusBarStyleFor(c),
  // No `statusBarBackgroundColor`: Android draws edge to edge now, so the
  // system bar is transparent and a background colour would be wrong.
  contentStyle: {backgroundColor: c.ground},
});

/** Default options for a normal screen. */
export const stackScreenOptions = (c: Colors): NativeStackNavigationOptions =>
  base(c, false);

/** For screens that own the full window — the picker line flow. */
export const fullBleedScreenOptions = (c: Colors): NativeStackNavigationOptions =>
  base(c, true);

/**
 * Flow screens: a single primary CTA, so the tab bar is hidden. List screens
 * keep it.
 *
 * Hiding the bar is a *tab navigator* concern, and it has to be decided on the
 * `Tab.Screen` — a native stack screen has no `tabBarStyle` prop, so the old
 * per-screen casts on the stack screens never reached the tab bar at all (that
 * was the Step 3 caveat: the bar stayed up over every flow screen). Each tab
 * passes `options={({route}) => ({tabBarStyle: hiddenFor(route)})}`; the
 * custom renderer in `tabbar.tsx` returns null for a `display: 'none'` style,
 * because `BottomTabView` does not apply `tabBarStyle` to a custom `tabBar`
 * itself — without that second half, `display: 'none'` would change nothing.
 */

/** The tab bar style for a tab route: hidden over a flow screen, unset else. */
export const hiddenFor = (route: {
  key: string;
  name: string;
  state?: unknown;
}):
  | {
      display: 'none';
    }
  | undefined => {
  const focused = getFocusedRouteNameFromRoute(
    route as Parameters<typeof getFocusedRouteNameFromRoute>[0],
  );
  return (FLOW_ROUTES as readonly string[]).includes(focused ?? '')
    ? {display: 'none'}
    : undefined;
};

/** Tab navigator options. The bar itself is rendered by `platform/tabbar`. */
export const tabScreenOptions = (_c: Colors): BottomTabNavigationOptions => ({
  headerShown: false,
  // Bottom tabs v6 has no `sceneStyle`; the scene background is set by the
  // navigator's own `sceneContainerStyle` in App instead.
  lazy: false,
});
