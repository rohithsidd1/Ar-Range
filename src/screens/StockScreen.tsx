import {useGo} from '../navigation/go';
import React, {useEffect, useState} from 'react';
import {View} from 'react-native';
import type {BottomTabScreenProps} from '@react-navigation/bottom-tabs';

import type {TabParamList} from '../navigation/types';
import {useAppData} from '../store/AppStore';
import {useStrings} from '../i18n/useStrings';
import {useLiveReload} from '../store/useCloudRefresh';
import {useThemedStyles} from '../theme';
import type {IconName} from '../ui/Icon';
import {AppHeader, ChipRow, Screen} from '../ui/primitives';
import {RailShell, useRailNav} from '../ui/rail';
import {useLayout} from '../ui/responsive';
import {CatalogScreen} from './CatalogScreen';
import {FindStockScreen} from './FindStockScreen';
import {HistoryScreen} from './HistoryScreen';
import {RacksScreen} from './RacksScreen';
import {BacklogScreen} from './BacklogScreen';

type Props = BottomTabScreenProps<TabParamList, 'StockTab'>;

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

export type StockSubTab = 'racks' | 'catalog' | 'find' | 'history' | 'backlog';

const SUB_TABS: StockSubTab[] = ['racks', 'catalog', 'find', 'history', 'backlog'];
const SUB_KEY: Record<StockSubTab, string> = {
  racks: 'stockSubRacks', catalog: 'stockSubCatalog', find: 'stockSubFind', history: 'stockSubHistory', backlog: 'stockSubBacklog',
};

export const StockScreen = ({navigation, route}: Props) => {
  const t = useStrings();
  const go = useGo();
  const app = useAppData();
  const styles = useThemedStyles(makeStyles);
  const {showRail} = useLayout();
  const rail = useRailNav('stock');
  const live = useLiveReload(true, 'sheets');
  /** Round 12: the shell draws the `RefreshControl`; this hands over its state. */
  const liveState = {
    onReload: live.onReload,
    busy: live.busy,
    failed: live.failed,
    clock: live.clock,
    syncBit: live.syncBit,
  };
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

  const title = t(SUB_KEY[tab]);

  // The frame's caption is the word and the dot, not a clock: `8 — List`
  // reads `Live`. `AppHeader` draws the dot itself for the live state.
  const syncState = live.busy
     ? {kind: 'syncing' as const, label: t('syncing')}
    : live.failed
       ? {kind: 'offline' as const, onRetry: live.onReload, label: t('homeOfflineRetry')}
       : {kind: 'live' as const, clock: live.clock, label: t('live')};

  const actions: Array<{
    icon: IconName;
    label: string;
    onPress: () => void;
    filled?: boolean;
  }> = [];
  if (tab === 'racks') {
    actions.push({
      icon: 'printer',
       label: t('stockPrintLabels'),
      onPress: () => go('RackLabels'),
    });
    if (app.can('create_rack')) {
      actions.push({
        icon: 'plus',
         label: t('stockNewRack'),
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
         label: t('stockNewItem'),
        onPress: () => go('CreateSku', {}),
        filled: true,
      });
    } else if (app.can('request_catalog')) {
      actions.push({
        icon: 'tag',
         label: t('stockRequestItem'),
        onPress: () => go('CreateSku', {mode: 'request'}),
      });
    }
  } else if (tab === 'history') {
    // `18 — List` also draws an empty group: History has no header action.
  }

  // Round 12: the shell is `Screen`. The sub-tab row becomes its **toolbar**, so
  // the 16 above and 12 below the pills are the primitive's — which is what puts
  // the first body element where `13 — List` puts its search field.
  // Scrolling strip, never squeezed: every label keeps its full width and
  // the row scrolls instead of truncating to an ellipsis.
  const subTabs = (
    <ChipRow
       items={SUB_TABS.map(key => ({label: t(SUB_KEY[key]), value: key}))}
      selected={tab}
      onSelect={v => setTab(v as StockSubTab)}
    />
  );

  const shell = (
    <Screen
      header={
        <AppHeader
          title={title}
          syncState={syncState}
          actions={actions}
        />
      }
      toolbar={subTabs}
      live
      liveState={liveState}
      scroll={false}>
      <View style={styles.body}>
        {/*
          Each sub-screen still types `navigation` as its own stack route, so
          the cast is honest about the mismatch: under the tab shell they are
          rendered by this screen and share its navigation object. Step 9
          rebuilds them with real props.
        */}
        {/*
          Round 13: all four render through `Screen`, and this shell is one too
          — so each child must be `embedded` or they nest a second shell (a
          second background, a second bottom clearance and a second system-bar
          declaration for one window). See `Screen`'s `embedded` prop.
        */}
        {tab === 'racks' ? (
          <RacksScreen embedded />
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
        {tab === 'backlog' ? (
          <BacklogScreen navigation={navigation as never} route={{} as never} embedded />
        ) : null}
      </View>
    </Screen>
  );

  /**
   * The 800 × 360 frame (`8 — Racks, landscape`) puts the nav rail down the
   * left of the whole Stock tab — header, sub-tabs and the active sub-screen
   * together — so the rail wraps the shell rather than any one sub-screen.
   */
  return showRail ? <RailShell {...rail}>{shell}</RailShell> : shell;
};

const makeStyles = () => ({
  body: {flex: 1},
});

export default StockScreen;
