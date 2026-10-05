import {useGo} from '../navigation/go';
import React, {useMemo, useState} from 'react';
import {FlatList, RefreshControl, ScrollView, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {useAppData} from '../store/AppStore';
import {useLiveReload} from '../store/useCloudRefresh';
import {useTheme, useThemedStyles, type Colors} from '../theme';
import {layout, space} from '../theme/tokens';
import {
  AppHeader,
  ChipRow,
  EmptyState,
  OfflineState,
  SearchField,
  Stack,
} from '../ui/primitives';
import {useLayout} from '../ui/responsive';
import {SkuPhoto} from '../ui/SkuPhoto';
import {refreshControlProps, scrollDefaults} from '../platform';
import {hit} from '../utils/search';
import {SkuListCard, SkuSkeletonCard} from './inventory/ItemCards';
import {invStrings as s} from './inventory/strings';

type Props = NativeStackScreenProps<RootStackParamList, 'Catalog'>;

type Filter = 'all' | 'incoming' | 'none';

/**
 * CATALOG — the Stock tab's second sub-tab.
 *
 * Matched to `13 — List` and its four states in
 * `design/pages/06-staff-inventory.html` (renders:
 * `design/renders/step9/13-*.png`): the search field with its scan glyph,
 * the All / Incoming / None filter, then one card per item. `13 — Empty, FM`
 * and `13 — No match` drop the filter, because with nothing to filter the row
 * has nothing to say.
 *
 * The root header and the sub-tab row belong to `StockScreen`, so the header
 * is only drawn when this screen is pushed on its own.
 */
export const CatalogScreen = ({navigation, embedded}: Props & {embedded?: boolean}) => {
  const go = useGo();
  const app = useAppData();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const {gutter} = useLayout();
  const live = useLiveReload(true, 'sheets');
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('all');

  const canCreate = app.can('create_sku');
  const canRequest = app.can('request_catalog');

  const incomingOf = (code: string) =>
    app.racks.reduce((n, r) => n + (app.stock[r.code]?.[code]?.incoming || 0), 0);

  const rows = useMemo(() => {
    const hitRows = app.skus.filter(sk => hit(q, sk.name, sk.barcode, sk.code));
    if (filter === 'all') return hitRows;
    const withIncoming = hitRows.filter(sk => incomingOf(sk.code) > 0);
    return filter === 'incoming' ? withIncoming : hitRows.filter(sk => incomingOf(sk.code) === 0);
    // `incomingOf` closes over the store maps, which are stable per load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [app.skus, app.racks, app.stock, q, filter]);

  const search = (
    <SearchField
      value={q}
      onChange={setQ}
      placeholder={s.catalogSearch}
      onScan={() => go('FindScan', {})}
    />
  );

  const filters = (
    <ChipRow
      equal
      items={[
        {label: s.filterAll, value: 'all'},
        {label: s.filterIncoming, value: 'incoming'},
        {label: s.filterNone, value: 'none'},
      ]}
      selected={filter}
      onSelect={v => setFilter(v as Filter)}
    />
  );

  const header = embedded ? null : (
    <AppHeader
      title={s.catalog}
      onBack={() => navigation.goBack()}
      syncState={
        live.busy
          ? {kind: 'syncing'}
          : live.failed
            ? {kind: 'offline', onRetry: live.onReload}
            : {kind: 'live', clock: live.clock}
      }
    />
  );

  const request = canRequest
    ? {label: s.requestItem, onPress: () => go('CreateSku', {mode: 'request'})}
    : undefined;

  if (!canCreate && !canRequest) {
    return (
      <View style={styles.root}>
        {header}
        <EmptyState
          icon="alert-triangle"
          title={s.notAllowedTitle}
          body={s.notAllowedBody}
        />
      </View>
    );
  }

  // `13 — No internet` keeps the search field and drops the filter row, the
  // way the loading frame does.
  if (rows.length === 0 && live.failed) {
    return (
      <View style={styles.root}>
        {header}
        <View style={[styles.head, {paddingHorizontal: gutter}]}>{search}</View>
        <OfflineState
          synced={live.syncedAt ? s.synced(live.clock) : s.notSynced}
          onRetry={live.onReload}
          title={s.offlineTitle}
        />
      </View>
    );
  }

  if (rows.length === 0 && live.busy) {
    return (
      <View style={styles.root}>
        {header}
        <ScrollView
          {...scrollDefaults}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            styles.body,
            {paddingHorizontal: gutter, paddingBottom: space.x6},
          ]}>
          <View style={styles.head}>{search}</View>
          <Stack gap="x3">
            {[0, 1, 2].map(i => (
              <SkuSkeletonCard key={i} />
            ))}
          </Stack>
        </ScrollView>
      </View>
    );
  }

  const requestOutline = {label: s.requestItem, onPress: () => go('CreateSku', {mode: 'request'}), outline: true};

  if (rows.length === 0) {
    return (
      <View style={styles.root}>
        {header}
        <View style={[styles.head, {paddingHorizontal: gutter}]}>{search}</View>
        <EmptyState
          icon={q ? 'search' : 'package'}
          title={q ? s.noMatchTitle : s.catalogEmptyTitle}
          body={q ? q : undefined}
          action={request ? (q ? requestOutline : request) : undefined}
        />
      </View>
    );
  }

  return (
    <View style={styles.root}>
      {header}
      <FlatList
        data={rows}
        keyExtractor={sk => sk.id}
        initialNumToRender={12}
        windowSize={7}
        {...scrollDefaults}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.body,
          {paddingHorizontal: gutter, paddingBottom: space.x6},
        ]}
        ListHeaderComponent={
          <View style={styles.head}>
            {search}
            {filters}
          </View>
        }
        renderItem={({item}) => (
          <SkuListCard
            name={item.name}
            barcode={item.barcode}
            onHand={app.totalOf(item.code)}
            incoming={incomingOf(item.code)}
            leading={item.imagePath ? <SkuPhoto sku={item} size={48} /> : undefined}
            onPress={() => go('Sku', {code: item.code})}
          />
        )}
        refreshControl={
          <RefreshControl
            {...refreshControlProps(color)}
            refreshing={live.busy}
            onRefresh={live.onReload}
          />
        }
      />
    </View>
  );
};

const makeStyles = (color: Colors) => ({
  root: {flex: 1, backgroundColor: color.ground},
  /** 16 between the header hairline and the first row (the Screen token). */
  body: {paddingTop: space.x4},
  /**
   * The search field and the filter row are one 10-gapped column: the frame
   * puts the field flush under the sub-tab row with the filter 10 under it
   * and the first card 10 under that.
   */
  head: {gap: layout.cardGap, paddingBottom: layout.cardGap},
});
