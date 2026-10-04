/**
 * PLATFORM ADAPTERS — the only place `Platform.OS` is allowed to matter.
 *
 * Everything platform-specific about how the app *feels* lives behind these
 * modules, one per behaviour, each with a tiny API:
 *
 *   press.ts       what a press looks like on each OS
 *   haptics.ts     what a press, success, error and selection feel like
 *   confirm.ts     a promise-returning confirm dialog
 *   sheet.tsx      the bottom sheet, on the TrueSheet native module
 *   sheetSizes.ts  the detent -> native size mapping (pure, unit-tested)
 *   navigation.ts  screen options and transitions
 *   back.ts        Android's hardware back: sheet, pop, Home, exit
 *   tabbar.tsx     the tab bar renderer for bottom-tabs
 *   edges.ts       safe-area insets merged with the Android navigation bar
 *   systemBars.tsx the system-bar style, declared per screen
 *   scroll.ts      scroll and pull-to-refresh defaults
 *   keyboard.tsx   the keyboard-avoiding wrapper and the return-key kinds
 *   (round 4 deleted sheetMath.ts: the native module owns detent geometry now)
 *
 * Screens and primitives import from here and never branch on the OS
 * themselves. That is the whole point: a screen should read the same on both
 * platforms, and only one file per behaviour decides how.
 */
export * from './back';
export * from './confirm';
export * from './edges';
export * from './haptics';
export * from './keyboard';
export * from './navigation';
export * from './press';
export * from './scroll';
export * from './sheet';
export * from './systemBars';
export {TabBar} from './tabbar';
