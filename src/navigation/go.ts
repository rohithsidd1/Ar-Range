import {useCallback} from 'react';
import {useNavigation} from '@react-navigation/native';

import {TAB_FOR, type RootStackParamList, type TabName} from './types';

/**
 * Every `navigate(screen, params)` shape the app accepts, as a tuple union.
 *
 * Derived from the param list rather than hand-written, so `go` keeps exactly
 * the checking `navigation.navigate` gives today: an unknown screen name or a
 * missing/extra param is still a compile error.
 */
type GoArgs = {
  [S in keyof RootStackParamList]: [S, RootStackParamList[S]]
}[keyof RootStackParamList];

/**
 * A navigate call with no params.
 *
 * The test is `undefined extends P`, not `P extends undefined`: a route typed
 * `{filter?: 'in' | 'out'} | undefined` accepts a bare `go('Sheets')`, and the
 * naive form would demand a second argument at every such call site.
 */
type GoArgsNoParams = {
  [S in keyof RootStackParamList]: undefined extends RootStackParamList[S]
    ? [S]
    : never;
}[keyof RootStackParamList];

type AnyGoArgs = GoArgs | GoArgsNoParams;

/**
 * Navigate across the five-tab shell.
 *
 * Under a single stack `navigation.navigate('CreateSku')` always works. Under
 * nested stacks it does not: `CreateSku` is a route of the **Stock** stack, so
 * a call from inside the Home stack finds no match in Home, bubbles to the tab
 * navigator, finds no match there either, and is dropped with a warning. The
 * fix is to name the owning tab and nest the screen:
 *
 *     navigate('Stock', {screen: 'CreateSku', params})
 *
 * `go` derives that tab from `TAB_FOR` and performs both steps in one call.
 * Because React Navigation bubbles an unhandled name to the parent, this works
 * from a screen nested at any depth, and it is also correct for same-tab
 * targets (the tab is already active, so only the push happens).
 *
 * Typed as a hook so the call sites read `go('Sku', {code})`.
 */
/**
 * The navigation call a `go(screen, params)` turns into.
 *
 * Split out from the hook so it can be tested as plain data: the repo has no
 * React testing library, and this is the part with the actual logic.
 */
export type GoPlan =
  /** A picker screen: navigate straight to it, no tab involved. */
  | {kind: 'direct'; name: string; params?: object}
  /** A staff screen: switch to the owning tab and push inside it. */
  | {kind: 'nested'; tab: TabName; screen: string; params?: object};

/** Stock sub-tabs are not routes: they resolve to the Stock root with a tab param. */
const STOCK_SUB_TAB: Record<string, 'racks' | 'catalog' | 'find' | 'history'> = {
  Racks: 'racks',
  Catalog: 'catalog',
  Find: 'find',
  History: 'history',
};

export const planGo = (screen: string, params?: object): GoPlan => {
  const sub = STOCK_SUB_TAB[screen];
  if (sub) {
    const merged = {...((params as object | undefined) ?? {}), tab: sub};
    return {kind: 'nested', tab: 'StockTab', screen: 'Stock', params: merged};
  }
  const tab = TAB_FOR[screen];
  if (!tab) {
    return params === undefined
      ? {kind: 'direct', name: screen}
      : {kind: 'direct', name: screen, params};
  }
  return params === undefined
    ? {kind: 'nested', tab, screen}
    : {kind: 'nested', tab, screen, params};
};

export const useGo = () => {
  const navigation = useNavigation();

  return useCallback(
    (...args: AnyGoArgs) => {
      const [screen, params] = args as [string, object | undefined];
      const plan = planGo(screen, params);
      const go = navigation.navigate as (...a: unknown[]) => void;
      if (plan.kind === 'direct') {
        go(
          plan.name,
          ...(plan.params === undefined ? [] : [plan.params]),
        );
        return;
      }
      go(plan.tab, {
        screen: plan.screen,
        ...(plan.params === undefined ? {} : {params: plan.params}),
      });
    },
    [navigation],
  );
};

export type Go = (...args: AnyGoArgs) => void;
