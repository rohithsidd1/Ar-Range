import React, {useState} from 'react';
import {FlatList, Platform, Pressable, RefreshControl, Text, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {useAppData} from '../store/AppStore';
import {useLiveReload} from '../store/useCloudRefresh';
import type {Sku} from '../store/types';
import {useTheme, useThemedStyles, type Colors} from '../theme';
import {Screen, SearchBar} from '../ui/primitives';
import {SkuPhoto} from '../ui/SkuPhoto';
import {hit} from '../utils/search';

type Props = NativeStackScreenProps<RootStackParamList, 'Catalog'>;

const CatalogRow = React.memo(
  ({item, total, incoming}: {item: Sku; total: number; incoming: number}) => {
    const styles = useThemedStyles(makeStyles);
    return (
      <View style={styles.card}>
        <SkuPhoto sku={item} size={44} />
        <View style={styles.mid}>
          <Text style={styles.name} numberOfLines={2}>
            {item.name}
          </Text>
          <Text style={styles.sub}>
            {item.barcode} · pack {item.pack.toLocaleString('en-IN')}
          </Text>
          {incoming > 0 ? (
            <View style={styles.chipAccentOutline}>
              <Text style={styles.chipAccentText}>
                +{incoming.toLocaleString('en-IN')} incoming
              </Text>
            </View>
          ) : null}
        </View>
        <View style={styles.right}>
          <Text style={styles.total}>{total.toLocaleString('en-IN')}</Text>
          <Text style={styles.unitsLabel}>units</Text>
        </View>
        <Text style={styles.chev}>{'\u203A'}</Text>
      </View>
    );
  },
);

export const CatalogScreen = ({navigation}: Props) => {
  const app = useAppData();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const live = useLiveReload(true, 'sheets');
  const [q, setQ] = useState('');

  const headerAction = app.can('create_sku') ? {
    label: '+ ITEM',
    onPress: () => navigation.navigate('CreateSku', {}),
  } : app.can('request_catalog') ? {
    label: 'REQUEST',
    onPress: () => navigation.navigate('CreateSku', {mode: 'request'}),
  } : undefined;

  const rows = app.skus.filter(s => hit(q, s.name, s.barcode, s.code));

  const renderRow = ({item}: {item: Sku}) => {
    const total = app.totalOf(item.code);
    const incoming = app.racks.reduce(
      (n, r) => n + (app.stock[r.code]?.[item.code]?.incoming || 0),
      0,
    );
    return (
      <Pressable
        onPress={() => navigation.navigate('Sku', {code: item.code})}
        style={({pressed}) => [styles.rowPress, pressed && {backgroundColor: color.n200}]}>
        <CatalogRow item={item} total={total} incoming={incoming} />
      </Pressable>
    );
  };

  if (!app.can('create_sku') && !app.can('request_catalog')) {
    return (
      <Screen
        title="Catalog"
        sub={app.can('create_sku') || app.can('request_catalog') ? `${app.skus.length} items` : ''}
        live
        list
        liveState={live}
        onBack={() => navigation.goBack()}>
        <Text style={styles.empty}>You do not have catalog access.</Text>
      </Screen>
    );
  }

  return (
    <Screen
      title="Catalog"
      sub={`${app.skus.length.toLocaleString('en-IN')} items`}
      headerAction={headerAction}
      toolbar={
        <View style={styles.toolbar}>
          <SearchBar
            value={q}
            onChangeText={setQ}
            placeholder="Search name, barcode or SKU"
            style={styles.searchBar}
          />
        </View>
      }
      live
      list
      liveState={live}
      onBack={() => navigation.goBack()}>
      <FlatList
        data={rows}
        renderItem={renderRow}
        keyExtractor={s => s.id}
        initialNumToRender={12}
        windowSize={7}
        removeClippedSubviews={Platform.OS === 'android'}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          <Text style={styles.empty}>
            {q
              ? 'No items match.'
              : 'Catalog is empty. Create on first inward scan, or add an item here.'}
          </Text>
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
    </Screen>
  );
};

const makeStyles = (color: Colors) => ({
  rowPress: {
    backgroundColor: 'transparent',
  },
  card: {
    backgroundColor: color.paper,
    borderWidth: 1,
    borderColor: color.divider,
    padding: 14,
    marginHorizontal: 12,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  mid: {flex: 1, minWidth: 0, gap: 2},
  name: {fontFamily: 'System', fontSize: 16, fontWeight: '600' as const, color: color.ink},
  sub: {
    fontFamily: 'System',
    fontSize: 12,
    color: color.n700,
    fontVariant: ['tabular-nums'],
  },
  chipAccentOutline: {
    alignSelf: 'flex-start' as const,
    borderWidth: 1,
    borderColor: color.accent,
    paddingHorizontal: 8,
    paddingVertical: 3,
    marginTop: 4,
  },
  chipAccentText: {
    fontFamily: 'System',
    fontSize: 10,
    fontWeight: '600' as const,
    color: color.accent,
  },
  right: {alignItems: 'flex-end' as const},
  total: {
    fontFamily: 'System',
    fontSize: 17,
    fontWeight: '800' as const,
    color: color.ink,
    fontVariant: ['tabular-nums'],
  },
  unitsLabel: {
    fontFamily: 'System',
    fontSize: 10,
    letterSpacing: 0.8,
    textTransform: 'uppercase' as const,
    color: color.n700,
  },
  chev: {fontFamily: 'System', fontSize: 22, color: color.n400},
  toolbar: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: color.divider,
  },
  searchBar: {
    flex: 1,
  },
  toolbarAction: {
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  toolbarActionText: {
    fontFamily: 'System',
    fontSize: 12,
    fontWeight: '600' as const,
    color: color.ink,
  },
  empty: {
    padding: 18,
    fontFamily: 'System',
    fontSize: 13,
    color: color.n700,
  },
});