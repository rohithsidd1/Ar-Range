import {useGo} from '../navigation/go';
import React, {useState} from 'react';
import {View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {useAppData} from '../store/AppStore';
import {useLiveReload} from '../store/useCloudRefresh';
import {useTheme, useThemedStyles, type Colors} from '../theme';
import {mono, space} from '../theme/tokens';
import type {IconName} from '../ui/Icon';
import {AppHeader, ChipRow} from '../ui/primitives';
import {useLayout} from '../ui/responsive';
import {CatalogScreen} from './CatalogScreen';
import {FindStockScreen} from './FindStockScreen';
import {HistoryScreen} from './HistoryScreen';
import {RacksScreen} from './RacksScreen';

type Props = NativeStackScreenProps<RootStackParamList, 'Stock'>;

/**
 * STOCK — the fourth tab, and the only one with sub-tabs.
 *
 * Matched to the `8 — List` frame in `design/pages/06-staff-inventory.html`
 * (render: `design/renders/step3/8-list.png`): a root header whose title is
 * the ACTIVE sub-tab, a green live-dot caption, the sub-tab row as pill chips
 * directly under it, then the sub-screen's own toolbar (search) unchanged.
 *
 * The right-side round buttons come from the active sub-tab, because the
 * frame shows them changing with it: Racks gets printer + a filled plus,
 * Catalog gets plus or REQUEST by permission, Find gets scan, History none.
 *
 * Sub-screen plumbing is deliberately a stub. The four screens below take an
 * `embedded` prop and still read `navigation` from their stack route, which
 * under the tab shell is this screen's route. Step 9 rebuilds them; until
 * then they render correctly but their back buttons pop to the tab root.
 */

export type StockSubTab = 'racks' | 'catalog' | 'find' | 'history';

const SUB_TABS: Array<{key: StockSubTab; label: string}> = [
  {key: 'racks', label: 'Racks'},
  {key: 'catalog', label: 'Catalog'},
  {key: 'find', label: 'Find'},
  {key: 'history', label: 'History'},
];

export const StockScreen = ({navigation}: Props) => {
  const go = useGo();
  const app = useAppData();
  useTheme();
  const styles = useThemedStyles(makeStyles);
  const {gutter} = useLayout();
  const live = useLiveReload(true, 'sheets');
  // Held for the life of the app, not pushed to a param: the sub-tab should
  // survive a tab switch but reset on a cold start.
  const [tab, setTab] = useState<StockSubTab>('racks');

  const title = SUB_TABS.find(t => t.key === tab)?.label ?? 'Stock';

  const syncState = live.busy
    ? {kind: 'syncing' as const}
    : live.failed
      ? {kind: 'offline' as const, onRetry: live.onReload}
      : {kind: 'live' as const, clock: live.clock};

  const actions: Array<{
    icon: IconName;
    label: string;
    onPress: () => void;
    filled?: boolean;
  }> = [];
  if (tab === 'racks') {
    actions.push({
      icon: 'printer',
      label: 'Labels',
      onPress: () => go('RackLabels'),
    });
    if (app.can('create_rack')) {
      actions.push({
        icon: 'plus',
        label: 'New rack',
        onPress: () => go('CreateRack'),
        filled: true,
      });
    }
  } else if (tab === 'catalog') {
    if (app.can('create_sku')) {
      actions.push({
        icon: 'plus',
        label: 'New item',
        onPress: () => go('CreateSku', {}),
        filled: true,
      });
    } else if (app.can('create_sku')) {
      actions.push({
        icon: 'plus',
        label: 'Request item',
        onPress: () =>
          go('CreateSku', {mode: 'request'}),
      });
    }
  } else if (tab === 'find') {
    actions.push({
      icon: 'scan-line',
      label: 'Scan',
      onPress: () => go('FindScan', {}),
    });
  }

  return (
    <View style={styles.root}>
      <AppHeader
        title={title}
        sub="Live"
        syncState={syncState}
        actions={actions}
      />
      <View style={[styles.subTabs, {paddingHorizontal: gutter}]}>
        <ChipRow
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
          <RacksScreen navigation={navigation as never} route={{} as never} embedded />
        ) : null}
        {tab === 'catalog' ? (
          <CatalogScreen navigation={navigation as never} route={{} as never} embedded />
        ) : null}
        {tab === 'find' ? (
          <FindStockScreen
            navigation={navigation as never}
            route={{params: undefined} as never}
            embedded
          />
        ) : null}
        {tab === 'history' ? (
          <HistoryScreen navigation={navigation as never} route={{} as never} embedded />
        ) : null}
      </View>
    </View>
  );
};

const makeStyles = (color: Colors) => ({
  root: {flex: 1, backgroundColor: color.ground},
  /** The sub-tab row sits directly under the header, above the toolbar. */
  subTabs: {
    backgroundColor: mono.surface,
    paddingBottom: space.x2,
  },
  body: {flex: 1},
});

export default StockScreen;
