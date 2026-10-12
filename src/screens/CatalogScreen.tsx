import {useGo} from '../navigation/go';
import React, {useMemo, useState} from 'react';
import {FlatList, RefreshControl, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {useAppData} from '../store/AppStore';
import {useLiveReload} from '../store/useCloudRefresh';
import {useTheme, useThemedStyles} from '../theme';
import {layout, space} from '../theme/tokens';
import {
  AppHeader,
  ChipRow,
  EmptyState,
  OfflineState,
  Screen,
  SearchField,
  Stack,
} from '../ui/primitives';
import {useLayout} from '../ui/responsive';
import {SkuPhoto} from '../ui/SkuPhoto';
import {refreshControlProps, scrollDefaults} from '../platform';
import {hit} from '../utils/search';
import {SkuListCard, SkuSkeletonCard} from './inventory/ItemCards';
import {useStrings} from '../i18n/useStrings';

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
  const t = useStrings();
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

  /*
   * THE 16 ABOVE THE FIELD, and it is the field's own.
   *
   * An embedded child stands its `BodyTop` down — there is no header hairline of
   * its own above it, and the host's toolbar already carries 12 below the
   * sub-tab chips, so the two cannot stack into 28. That stand-down took the
   * gap away from the search field too, which is the first thing under the
   * toolbar on all four sub-tabs, and left it touching. Putting the 16 on the
   * field gives the gap back where it belongs: the band above a search bar is
   * the search bar's spacing, not a margin hanging off the top of a list.
   *
   * Only when embedded. Standalone, the shell's own `BodyTop` still supplies it,
   * and a second 16 would make 32.
   */
  const search = (
    <View style={embedded ? styles.searchTop : null}>
      <SearchField
        value={q}
        onChange={setQ}
        placeholder={t('invCatalogSearch')}
        onScan={() => go('FindScan', {})}
      />
    </View>
  );

  const filters = (
    // Scrolling strip, never squeezed: every label keeps its full width and
    // the row scrolls instead of truncating to an ellipsis.
    <ChipRow
      items={[
        {label: t('invFilterAll'), value: 'all'},
        {label: t('invFilterIncoming'), value: 'incoming'},
        {label: t('invFilterNone'), value: 'none'},
      ]}
      selected={filter}
      onSelect={v => setFilter(v as Filter)}
    />
  );

  const header = embedded ? null : (
    <AppHeader
      title={t('invCatalog')}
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
    ? {label: t('invRequestItem'), onPress: () => go('CreateSku', {mode: 'request'})}
    : undefined;

  if (!canCreate && !canRequest) {
    return (
      <Screen list embedded={embedded} header={header}>
        <EmptyState
          icon="alert-triangle"
          title={t('invNotAllowedTitle')}
          body={t('invNotAllowedBody')}
        />
      </Screen>
    );
  }

  // `13 — No internet` keeps the search field and drops the filter row, the
  // way the loading frame does.
  if (rows.length === 0 && live.failed) {
    return (
      <Screen list embedded={embedded} header={header}>
        <View style={styles.head}>{search}</View>
        <OfflineState
          synced={live.syncedAt ? t('invSyncedFmt', {clock: live.clock}) : t('notSynced')}
          onRetry={live.onReload}
          title={t('noInternet')}
        />
      </Screen>
    );
  }

  if (rows.length === 0 && live.busy) {
    return (
      <Screen list embedded={embedded} header={header} bodyBottom={space.x6}>
        <View style={styles.head}>{search}</View>
        <Stack gap="x3">
          {[0, 1, 2].map(i => (
            <SkuSkeletonCard key={i} />
          ))}
        </Stack>
      </Screen>
    );
  }

  const requestOutline = {label: t('invRequestItem'), onPress: () => go('CreateSku', {mode: 'request'}), outline: true};

  if (rows.length === 0) {
    return (
      <Screen list embedded={embedded} header={header}>
        <View style={styles.head}>{search}</View>
        <EmptyState
          icon={q ? 'search' : 'package'}
          title={q ? t('invNoMatchTitle') : t('invEmptyTitle')}
          body={q ? q : undefined}
          action={request ? (q ? requestOutline : request) : undefined}
        />
      </Screen>
    );
  }

  //
  // Round 12: `Screen` is the shell, and it hands the 16 under the header
  // hairline (plus the gutter and the bottom) to the list's own content
  // container — a list cannot take that padding on a wrapper.
  return (
    <Screen
      list
      embedded={embedded}
      header={header}
      contentPadding={{horizontal: gutter, bottom: space.x6}}>
      <FlatList
        data={rows}
        keyExtractor={sk => sk.id}
        initialNumToRender={12}
        windowSize={7}
        {...scrollDefaults}
        keyboardShouldPersistTaps="handled"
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
            racks={app.racksFor(item.id)}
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
    </Screen>
  );
};

const makeStyles = () => ({
  /** The field’s own 16 above it; see the note at its call site. */
    searchTop: {paddingTop: space.x4},
  /**
   * The search field and the filter row are one 10-gapped column: the frame
   * puts the field flush under the sub-tab row with the filter 10 under it
   * and the first card 10 under that.
   */
  head: {gap: layout.cardGap, paddingBottom: layout.cardGap},
});
