import {Platform} from 'react-native';
import type {BottomTabNavigationOptions} from '@react-navigation/bottom-tabs';
import type {NativeStackNavigationOptions} from '@react-navigation/native-stack';

import type {Colors} from '../theme';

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

/** Tab navigator options. The bar itself is rendered by `platform/tabbar`. */
export const tabScreenOptions = (_c: Colors): BottomTabNavigationOptions => ({
  headerShown: false,
  // Bottom tabs v6 has no `sceneStyle`; the scene background is set by the
  // navigator's own `sceneContainerStyle` in App instead.
  lazy: false,
});
