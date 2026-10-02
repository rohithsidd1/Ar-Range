import {useGo} from '../navigation/go';
import React, {useState} from 'react';
import {
  FlatList,
  RefreshControl,
  View,
} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {useAppData} from '../store/AppStore';
import {useLiveReload} from '../store/useCloudRefresh';
import {useTheme, useThemedStyles, type Colors} from '../theme';
import {space} from '../theme/tokens';
import {
  AppHeader,
  Card,
  EmptyState,
  Numeral,
  Pill,
  Row,
  SearchField,
  Toolbar,
} from '../ui/primitives';
import {useLayout} from '../ui/responsive';
import {SkuPhoto} from '../ui/SkuPhoto';
import {hit} from '../utils/search';
import {scrollDefaults} from '../platform';

type Props = NativeStackScreenProps<RootStackParamList, 'Catalog'>;

/** Inventory — Catalog. List screen: CTA in the header, search in the Toolbar. */
export const CatalogScreen = ({navigation, embedded}: Props & {embedded?: boolean}) => {
  const go = useGo();
  const app = useAppData();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const {gutter} = useLayout();
  const live = useLiveReload(true, 'sheets');
  const [q, setQ] = useState('');

  const canCreate = app.can('create_sku');
  const canRequest = app.can('request_catalog');
  const rows = app.skus.filter(s => hit(q, s.name, s.barcode, s.code));

  // When embedded in StockScreen the root header and the sub-tab row come
  // from the parent, so this screen contributes its list only.
  const header = embedded ? null : (
    <AppHeader
      title="Catalog"
      sub={`${app.skus.length.toLocaleString('en-IN')} items`}
      onBack={() => navigation.goBack()}
      action={
        canCreate
          ? {
              label: 'Item',
              icon: 'plus',
              onPress: () => go('CreateSku', {}),
            }
          : canRequest
            ? {
                label: 'Request',
                onPress: () => go('CreateSku', {mode: 'request'}),
              }
            : undefined
      }
      syncState={
        live.busy
          ? {kind: 'syncing'}
          : live.failed
            ? {kind: 'offline', onRetry: live.onReload}
            : {kind: 'live', clock: live.clock}
      }
    />
  );

  if (!canCreate && !canRequest) {
    return (
      <View style={styles.root}>
        {header}
        <EmptyState
          icon="alert-triangle"
          title="No catalog access"
          body="You do not have catalog permissions."
        />
      </View>
    );
  }

  return (
    <View style={styles.root}>
      {header}
      <Toolbar>
        <SearchField
          value={q}
          onChange={setQ}
          placeholder="Search name, barcode or SKU"
        />
      </Toolbar>
      <FlatList
        data={rows}
        keyExtractor={s => s.id}
        initialNumToRender={12}
        windowSize={7}
        {...scrollDefaults}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.listContent,
          {paddingHorizontal: gutter, paddingBottom: space.x6},
        ]}
        renderItem={({item}) => {
          const total = app.totalOf(item.code);
          const incoming = app.racks.reduce(
            (n, r) => n + (app.stock[r.code]?.[item.code]?.incoming || 0),
            0,
          );
          return (
            <Card
              gapless
              onPress={() => go('Sku', {code: item.code})}>
              <Row
                leading={<SkuPhoto sku={item} size={44} />}
                title={item.name}
                sub={`${item.barcode} · pack ${item.pack.toLocaleString('en-IN')}`}
                trailing={
                  <View style={styles.trailing}>
                    <Numeral value={total} unit="units" />
                    {incoming > 0 ? (
                      <Pill
                        text={`+${incoming.toLocaleString('en-IN')} incoming`}
                        tone="in"
                      />
                    ) : null}
                  </View>
                }
              />
            </Card>
          );
        }}
        ListEmptyComponent={
          <EmptyState
            icon="boxes"
            title={q ? 'No items match' : 'Catalog is empty'}
            body={
              q
                ? 'Try another name, barcode or SKU.'
                : 'Create on first inward scan, or add an item here.'
            }
          />
        }
        refreshControl={
          <RefreshControl
            refreshing={live.busy}
            onRefresh={live.onReload}
            tintColor={color.accent}
            colors={[color.accent]}
            progressBackgroundColor={color.ground}
            title="Release for live stock"
            titleColor={color.n700}
          />
        }
      />
    </View>
  );
};

const makeStyles = (color: Colors) => ({
  root: {flex: 1, backgroundColor: color.ground},
  listContent: {paddingTop: space.x2},
  trailing: {alignItems: 'flex-end' as const, gap: space.x1},
});