import React, {useEffect, useSyncExternalStore} from 'react';

import {
  SystemBars,
  type BarSurface,
} from './edges';

export type {BarSurface};
export {
  statusBarStyleForSurface,
  systemBarStyleForSurface,
} from './edges';

/**
 * SYSTEM BARS — the system-bar style, declared per screen.
 *
 * iOS gets its status-bar glyphs from `statusBarStyle` on the screen
 * (`navigation.ts`, owned by react-native-screens — see `edges.ts` for why
 * RN core's `StatusBar` cannot be used as well). Android cannot do that: the
 * edge-to-edge library drives a **window** flag, so there is exactly one
 * `<SystemBars>` in the app and it has to be told what the current screen
 * wants.
 *
 * So the *declaration* is per screen (`useScreenBars`, called by `Screen` from
 * its `dark` prop) and the *application* is single: the newest declaration
 * wins, and unmounting a screen hands the bar back to the one below it. A
 * screen therefore never imports the library and never knows the platform
 * exists, and the mapping from "the surface I draw" to "the glyphs I need" is
 * one function in `edges.ts` that a test can read.
 *
 * THE FINDER SCREENS ARE THE DARK ONES. The camera plate is `#161616`
 * (`cameraPlate`), so a screen whose chrome at the top is that plate needs
 * light glyphs over it; every other screen is on `ground`/`paper` and needs
 * dark glyphs. Today no staff screen draws a dark header — Step 9b rebuilt
 * `FindScanScreen` as a white screen with an inset plate, so its former
 * per-screen override was removed — and in practice every screen declares
 * `light`. The registry is the mechanism waiting for the first dark one.
 */

/** The theme's own surface, for a screen that has not declared one. */
export const surfaceForScheme = (scheme: 'light' | 'dark'): BarSurface => scheme;

/* ------------------------------------------------------------------ */
/* The registry                                                        */
/* ------------------------------------------------------------------ */

/**
 * Mounted screens, oldest first. The last entry is the one on top, which is
 * the focused one: a native stack mounts the screen it pushes after the one
 * it pushed over, and a pop unmounts it.
 *
 * A screen that does not declare a surface registers nothing, so a light
 * screen on top of a dark one leaves the bar dark — the reverse would be a
 * wrong glyph on the dark screen underneath. `surfaceForScheme` is therefore
 * the fallback for the app's own theme rather than a per-screen 'light'.
 */
const mounted: BarSurface[] = [];
const listeners = new Set<() => void>();

const emit = () => {
  listeners.forEach(l => l());
};

const subscribe = (l: () => void): (() => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

/** The surface the bar should be drawn for right now. */
export const activeSurface = (fallback: BarSurface): BarSurface =>
  mounted.length ? mounted[mounted.length - 1] : fallback;

/**
 * Declare the surface this screen draws at the top of the window, for as long
 * as it is mounted. Pass `active={false}` from a screen that knows it is not
 * focused (the scan screens, which poll `useIsFocused`) to hand the bar back
 * to the screen underneath while they are in the background.
 */
export const useScreenBars = (
  surface: BarSurface,
  active = true,
): void => {
  useEffect(() => {
    if (!active) return;
    mounted.push(surface);
    emit();
    return () => {
      const i = mounted.lastIndexOf(surface);
      if (i >= 0) mounted.splice(i, 1);
      emit();
    };
  }, [surface, active]);
};

/**
 * The app's one `<SystemBars>`, reading the focused screen's declaration.
 *
 * `scheme` is the theme, and only matters while no screen has declared
 * anything — which is the moment before the first screen mounts.
 */
export const ScreenBars: React.FC<{scheme: 'light' | 'dark'}> = ({scheme}) => {
  const surface = useSyncExternalStore(
    subscribe,
    () => activeSurface(surfaceForScheme(scheme)),
    () => surfaceForScheme(scheme),
  );
  // `SystemBars` is the one that knows iOS ignores it.
  return <SystemBars surface={surface} />;
};
