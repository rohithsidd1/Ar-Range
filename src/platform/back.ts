import {useEffect} from 'react';
import {BackHandler, Platform} from 'react-native';

/**
 * BACK — Android's hardware back, in one table.
 *
 * iOS has no hardware back: the platform's own back is the interactive edge
 * swipe, which `navigation.ts` enables on every stack
 * (`gestureEnabled`), and a screen that needs to
 * intercept a leave intercepts it with `beforeRemove` — which is what
 * `PickerLineScreen` does, so the iOS swipe and the Android key walk the
 * picker line's three steps back the same way.
 *
 * Android's back is a single hardware key that has to mean one thing at a
 * time, and it means *the sheet*, not the screen. `resolveBack` is that
 * precedence, as data, so it can be pinned by a test:
 *
 *   sheet open      -> close the sheet (the app's overlays are above the
 *                      navigator and are not part of its history)
 *   stack can pop   -> the platform's own pop (we return `false`)
 *   another tab     -> the Home tab, so back never walks *through* the app
 *   Home, at root   -> exit
 *
 * Predictive back is DISABLED in `AndroidManifest.xml`
 * (`android:enableOnBackInvokedCallback="false"`). When it was on, the
 * system consumed the press without consulting the JS `BackHandler` and
 * without popping the native stack — every back press on a pushed screen
 * finished the activity instead of popping to the previous screen. With it
 * off, the press routes through the JS handlers (this one, then the
 * navigator's own): returning `false` pops the native stack with the OS's
 * own animation. There is no predictive-back animation on this setup, and
 * that is the price of a back key that works.
 */

/** The tab back returns to. Not configurable: the design names Home. */
export const HOME_TAB = 'HomeTab';

/**
 * What a back press should do, most specific first. `default` is the answer
 * when the platform already knows what to do — the native stack pops — so a
 * handler returns `false` and the animation is the OS's own.
 */
export type BackOutcome = 'close-sheet' | 'default' | 'home-tab' | 'exit';

export interface BackContext {
  /** A bottom sheet or action sheet is open above the navigator. */
  sheetOpen?: boolean;
  /** The focused tab, in the five-tab staff shell. */
  tab?: string;
  /**
   * Whether the focused stack has somewhere to go back to. Supplied by the
   * caller (from the navigator's own state), because only it knows.
   */
  canGoBack?: boolean;
  /** Which tab is home; defaults to {@link HOME_TAB}. */
  homeTab?: string;
}

/**
 * The precedence above, as a pure function. Both platforms share it; iOS
 * simply never calls it, because there is no back key to press.
 */
export const resolveBack = ({
  sheetOpen,
  tab,
  canGoBack,
  homeTab = HOME_TAB,
}: BackContext): BackOutcome => {
  if (sheetOpen) return 'close-sheet';
  if (canGoBack) return 'default';
  if (tab && tab !== homeTab) return 'home-tab';
  return 'exit';
};

/**
 * Subscribe a hardware-back handler.
 *
 * A handler returns `false` to let the platform handle the press — the native
 * stack's own pop, and its predictive-back animation. A no-op on iOS, so no
 * caller has to know whether it is running there.
 */
export const registerBackHandler = (handler: () => boolean): (() => void) => {
  if (Platform.OS !== 'android') return () => {};
  const sub = BackHandler.addEventListener('hardwareBackPress', handler);
  return () => sub.remove();
};

/**
 * Leave the app. Android only: on iOS there is no back key, so this is never
 * reached, and it reports that it consumed nothing.
 */
export const exitApp = (): boolean => {
  if (Platform.OS !== 'android') return false;
  BackHandler.exitApp();
  return true;
};

/** Which shell the handler is serving. */
export type BackShell = 'tabs' | 'stack';

/**
 * The slice of a navigation state the rule needs. `PartialState` from
 * react-navigation is deliberately not used: the tree is read defensively
 * (a nested `state` is absent for a navigator that has never navigated), and
 * `PartialState` makes `index` optional in a way that hides that.
 */
export interface NavTree {
  index?: number;
  routes?: Array<{name?: string; state?: NavTree | undefined}>;
}

/**
 * Read {@link BackContext} out of a navigator's state.
 *
 * The staff shell is tabs inside one root stack: the root's focused route is
 * either `Tabs` (read the active tab out of its nested state; the root stack
 * has nothing to pop) or a detail screen above it (pop it). A tab index is
 * never back history — switching tabs does not push. A bare stack answers
 * for itself. The shell decides whether the focused route is a tab at all —
 * the picker's single stack must not have `PickerHome` mistaken for a tab,
 * or back would try to navigate to a route it does not have.
 */
export const backContextFrom = (
  state: NavTree | undefined,
  {shell, homeTab = HOME_TAB}: {shell: BackShell; homeTab?: string},
): BackContext => {
  const index = state?.index ?? 0;
  const focused = state?.routes?.[index];
  if (shell === 'tabs' && focused?.name === 'Tabs') {
    const nested = focused?.state;
    const nestedIndex = nested?.index ?? 0;
    return {
      tab: nested?.routes?.[nestedIndex]?.name,
      canGoBack: false,
      homeTab,
    };
  }
  // A detail above Tabs (staff) or any pushed picker screen: the stack pops.
  return {
    tab: undefined,
    canGoBack: index > 0,
    homeTab,
  };
};

/** The navigation container ref `App` owns; it is the only state reader. */
export type BackRef = {
  getRootState: () => NavTree | undefined;
  navigate: (name: string, params?: object) => void;
};

/**
 * The root back handler for a navigator: the last thing that sees the key.
 *
 * Mount it once per shell, below the `NavigationContainer`, and it decides
 * only the two outcomes a navigator cannot decide for itself: switching to
 * Home, and exiting. A press it does not claim returns `false`, which is what
 * lets the native stack pop and play its own predictive-back animation.
 *
 * It reads the *root* state rather than a hook, because the picker shell and
 * the staff shell have different shapes and the ref is the one thing both
 * shells share — `useNavigationState` inside a navigator reads that
 * navigator, and the handler sits above both.
 */
export const useRootBack = (
  ref: BackRef,
  {shell, sheetOpen}: {shell: BackShell; sheetOpen?: boolean},
): void => {
  useEffect(
    () =>
      registerBackHandler(() => {
        const outcome = resolveBack({
          ...backContextFrom(ref.getRootState(), {shell}),
          sheetOpen,
        });
        if (outcome === 'home-tab') {
          // Tab roots live inside `Tabs`: switching tabs is a nested
          // navigate, not a bare tab name (which the root stack does not own).
          ref.navigate('Tabs', {screen: HOME_TAB});
          return true;
        }
        if (outcome === 'exit') return exitApp();
        return false;
      }),
    [ref, shell, sheetOpen],
  );
};
