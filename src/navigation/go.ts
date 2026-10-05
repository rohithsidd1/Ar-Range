import {useCallback, useMemo} from 'react';
import {useNavigation, useRoute} from '@react-navigation/native';

import {
  TAB_ORDER,
  TAB_ROOT,
  type RootStackParamList,
  type TabName,
} from './types';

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
 * Navigate in the tabs-inside-one-root-stack shell.
 *
 * Every screen except the five tab roots is a root-stack route, so
 * `go(screen, params)` is a plain `navigation.navigate(screen, params)` —
 * no owning-tab lookup, no nesting, nothing to drift. The five roots are
 * the only special case: they live inside `Tabs`, so reaching one means
 * switching tabs — `navigate('Tabs', {screen})` — with the tab's own params
 * (Stock's sub-tab, Sheets' filter, Inbox's selection) riding along.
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
  /** A root-stack screen: navigate straight to it by name. */
  | {kind: 'direct'; name: string; params?: object}
  /** A tab root: switch tabs, carrying the tab's own params. */
  | {kind: 'tab'; tab: TabName; params?: object};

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
    return {kind: 'tab', tab: 'StockTab', params: merged};
  }
  const tab = TAB_ROOT[screen];
  if (!tab) {
    return params === undefined
      ? {kind: 'direct', name: screen}
      : {kind: 'direct', name: screen, params};
  }
  return params === undefined ? {kind: 'tab', tab} : {kind: 'tab', tab, params};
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
      go('Tabs', {
        screen: plan.tab,
        ...(plan.params === undefined ? {} : {params: plan.params}),
      });
    },
    [navigation],
  );
};

export type Go = (...args: AnyGoArgs) => void;

/**
 * Is this screen one of the five tab roots?
 *
 * Round 13: the bottom clearance differs between the two kinds of screen — a tab
 * root only has to clear its own last row, a root-stack screen has to clear the
 * home indicator — so the shell needs to know which it is. That is a property
 * of the route, not something a screen should declare, and reading it here
 * keeps `@react-navigation` out of the primitives.
 *
 * The five roots are the only route names ending in `Tab`, and `TAB_ORDER` is
 * the closed list of them, so the check is membership rather than a suffix
 * guess.
 */
export const useTabRoot = (): boolean => {
  const route = useRoute();
  return useMemo(
    () => (TAB_ORDER as readonly string[]).includes(route.name),
    [route.name],
  );
};
