import {useGo} from '../navigation/go';
import React, {useEffect, useState} from 'react';
import {View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {useAppData} from '../store/AppStore';
import {useLiveReload} from '../store/useCloudRefresh';
import {useTheme, useThemedStyles, type Colors} from '../theme';
import {space} from '../theme/tokens';
import type {IconName} from '../ui/Icon';
import {AppHeader, ChipRow} from '../ui/primitives';
import {RailShell, useRailNav} from '../ui/rail';
import {contentColumnStyle, useLayout} from '../ui/responsive';
import {CatalogScreen} from './CatalogScreen';
import {FindStockScreen} from './FindStockScreen';
import {HistoryScreen} from './HistoryScreen';
import {RacksScreen} from './RacksScreen';
import {stockShellStrings as s} from './stock/strings';

type Props = NativeStackScreenProps<RootStackParamList, 'Stock'>;

/**
 * STOCK — the fourth tab, and the only one with sub-tabs.
 *
 * Matched to the `8 — List` frame in `design/pages/06-staff-inventory.html`
 * (render: `design/renders/step9/8-list.png`): a root header whose title is
 * the ACTIVE sub-tab, a green live-dot caption, the sub-tab row as equal
 * pill chips directly under it, then the sub-screen's own toolbar (search)
 * unchanged.
 *
 * The right-side round buttons come from the active sub-tab, because the
 * frame shows them changing with it: Racks gets printer + a filled plus,
 * Catalog gets plus or REQUEST by permission, Find gets scan, History none.
 *
 * Sub-screen plumbing is deliberately a stub. The four screens below take an
 * `embedded` prop and still read `navigation` from their stack route, which
 * under the tab shell is this screen's route. Step 9 rebuilds them with real
 * props.
 */

export type StockSubTab = 'racks' | 'catalog' | 'find' | 'history';

const SUB_TABS: Array<{key: StockSubTab; label: string}> = (
  ['racks', 'catalog', 'find', 'history'] as const
).map(key => ({key, label: s.subTabs[key]}));

export const StockScreen = ({navigation, route}: Props) => {
  const go = useGo();
  const app = useAppData();
  useTheme();
  const styles = useThemedStyles(makeStyles);
  const {gutter, contentMax, showRail} = useLayout();
  const rail = useRailNav('stock');
  const live = useLiveReload(true, 'sheets');
  // Held for the life of the app, not pushed to a param: the sub-tab should
  // survive a tab switch but reset on a cold start. An incoming
  // `go('Stock', {tab})` (or the `Find`/`Catalog` aliases in `planGo`)
  // selects the sub-tab.
  const [tab, setTab] = useState<StockSubTab>('racks');
  const paramTab = (route.params as {tab?: StockSubTab} | undefined)?.tab;
  useEffect(() => {
    if (paramTab && paramTab !== tab) setTab(paramTab);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paramTab]);

  const title = SUB_TABS.find(t => t.key === tab)?.label ?? s.subTabs.racks;

  // The frame's caption is the word and the dot, not a clock: `8 — List`
  // reads `Live`. `AppHeader` draws the dot itself for the live state.
  const syncState = live.busy
    ? {kind: 'syncing' as const, label: s.syncing}
    : live.failed
      ? {kind: 'offline' as const, onRetry: live.onReload, label: s.offline}
      : {kind: 'live' as const, clock: live.clock, label: s.live};

  const actions: Array<{
    icon: IconName;
    label: string;
    onPress: () => void;
    filled?: boolean;
  }> = [];
  if (tab === 'racks') {
    actions.push({
      icon: 'printer',
      label: s.printLabels,
      onPress: () => go('RackLabels'),
    });
    if (app.can('create_rack')) {
      actions.push({
        icon: 'plus',
        label: s.newRack,
        onPress: () => go('CreateRack'),
        filled: true,
      });
    }
  } else if (tab === 'catalog') {
    /*
      Find gets NO header disc at all: every `16 — *` frame draws an empty
      0-wide button group beside the title. The scan affordance is the glyph
      inside the search field and the `Scan box` pill in `16 — Start`.
    */
    // `13 — List` gives create_sku a FILLED plus disc; `13 — Empty, FM` gives
    // a request-only user an unfilled tag disc. Two different permissions, two
    // different affordances — the earlier code branched on `create_sku` twice,
    // so a request-only floor manager never saw the request action at all.
    if (app.can('create_sku')) {
      actions.push({
        icon: 'plus',
        label: s.newItem,
        onPress: () => go('CreateSku', {}),
        filled: true,
      });
    } else if (app.can('request_catalog')) {
      actions.push({
        icon: 'tag',
        label: s.requestItem,
        onPress: () => go('CreateSku', {mode: 'request'}),
      });
    }
  } else if (tab === 'history') {
    // `18 — List` also draws an empty group: History has no header action.
  }

  const shell = (
    <View style={styles.root}>
      <AppHeader title={title} syncState={syncState} actions={actions} />
      {/*
        The sub-tab row: a 40-high pill row flush under the header with 12
        below it, so the first body element starts at 142 — which is exactly
        where `13 — List` puts its search field. The frame draws each pill in a
        48-high hit box overhung by 4; that overhang is hit area, so
        `chipGroup` carries no vertical padding and the pills ARE the row.
      */}
      <View
        style={[styles.subTabs, contentColumnStyle(contentMax), {paddingHorizontal: gutter}]}>
        <ChipRow
          equal
          items={SUB_TABS.map(t => ({label: t.label, value: t.key}))}
          selected={tab}
          onSelect={v => setTab(v as StockSubTab)}
        />
      </View>
      <View style={styles.body}>
        {/*
          Each sub-screen still types `navigation` as its own stack route, so
          the cast is honest about the mismatch: under the tab shell they are
          rendered by this screen and share its navigation object. Step 9
          rebuilds them with real props.
        */}
        {tab === 'racks' ? (
          <RacksScreen />
        ) : null}
        {tab === 'catalog' ? (
          <CatalogScreen navigation={navigation as never} route={{} as never} embedded />
        ) : null}
        {tab === 'find' ? (
          <FindStockScreen
            navigation={navigation as never}
            route={
              {
                params: {
                  q: (route.params as {q?: string} | undefined)?.q,
                },
              } as never
            }
            embedded
          />
        ) : null}
        {tab === 'history' ? (
          <HistoryScreen navigation={navigation as never} route={{} as never} embedded />
        ) : null}
      </View>
    </View>
  );

  /**
   * The 800 × 360 frame (`8 — Racks, landscape`) puts the nav rail down the
   * left of the whole Stock tab — header, sub-tabs and the active sub-screen
   * together — so the rail wraps the shell rather than any one sub-screen.
   */
  return showRail ? <RailShell {...rail}>{shell}</RailShell> : shell;
};

const makeStyles = (color: Colors) => ({
  root: {flex: 1, backgroundColor: color.ground},
  /**
   * The sub-tab row sits on white, flush under the header, with 12 below it.
   * The pills are 40 high and carry no vertical padding of their own, so the
   * first body element of every sub-screen starts 142 down — which is exactly
   * where `13 — List`, `16 — Start` and `18 — List` put their search fields.
   */
  subTabs: {backgroundColor: color.paper, paddingBottom: space.x3},
  body: {flex: 1},
});

export default StockScreen;
