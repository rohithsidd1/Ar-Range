import React, {useState} from 'react';
import {FlatList, Platform, Pressable, RefreshControl, Text, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {useAppData} from '../store/AppStore';
import {useLiveReload} from '../store/useCloudRefresh';
import type {Sku} from '../store/types';
import {font, useTheme, useThemedStyles, type Colors} from '../theme';
import {PrimaryButton, Screen, SearchBar} from '../ui/primitives';
import {SkuPhoto} from '../ui/SkuPhoto';
import {hit} from '../utils/search';

type Props = NativeStackScreenProps<RootStackParamList, 'Catalog'>;

const ROW_H = 68;

const CatalogRow = React.memo(
  ({item, total, racks, incoming}: {item: Sku; total: number; racks: number; incoming: number}) => {
    const styles = useThemedStyles(makeStyles);
    return (
      <View style={styles.rowInner}>
        <SkuPhoto sku={item} size={40} />
        <View style={{flex: 1, minWidth: 0}}>
          <Text style={styles.name}>{item.name}</Text>
          <Text style={styles.sub}>
            {item.barcode} · {item.code} · pack {item.pack}
            {incoming > 0 ? ` · ${incoming} incoming` : ''}
          </Text>
        </View>
        <View style={{alignItems: 'flex-end'}}>
          <Text style={styles.total}>{total}</Text>
          <Text style={styles.racks}>
            {racks} {racks === 1 ? 'rack' : 'racks'}
          </Text>
        </View>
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
  const rows = app.skus.filter(s => hit(q, s.name, s.barcode, s.code));

  const renderRow = ({item}: {item: Sku}) => (
    <Pressable
      onPress={() => navigation.navigate('Sku', {code: item.code})}
      style={({pressed}) => [styles.rowPress, pressed && {backgroundColor: color.n200}]}>
      <CatalogRow
        item={item}
        total={app.totalOf(item.code)}
        racks={app.racksWith(item.code).length}
        incoming={app.racks.reduce(
          (n, r) => n + (app.stock[r.code]?.[item.code]?.incoming || 0),
          0,
        )}
      />
    </Pressable>
  );

  return (
    <Screen
      title="Catalog"
      sub={`${app.skus.length} items`}
      live
      list
      liveState={live}
      onBack={() => navigation.goBack()}>
      <FlatList
        data={rows}
        renderItem={renderRow}
        keyExtractor={s => s.id}
        getItemLayout={(_, index) => ({
          length: ROW_H,
          offset: ROW_H * index,
          index,
        })}
        initialNumToRender={12}
        windowSize={7}
        removeClippedSubviews={Platform.OS === 'android'}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <SearchBar
            value={q}
            onChangeText={setQ}
            placeholder="Search name, barcode or SKU"
          />
        }
        ListEmptyComponent={
          <Text style={styles.empty}>
            {q
              ? 'No items match.'
              : 'Catalog is empty. Create on first inward scan, or add an item here.'}
          </Text>
        }
        ListFooterComponent={
          app.can('create_sku') ? (
            <PrimaryButton
              label="+ CREATE ITEM"
              ink
              size="md"
              onPress={() => navigation.navigate('CreateSku', {})}
            />
          ) : app.can('request_catalog') ? (
            <PrimaryButton
              label="+ REQUEST ITEM"
              ink
              size="md"
              onPress={() => navigation.navigate('CreateSku', {mode: 'request'})}
            />
          ) : null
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
  row: {
    minHeight: 48,
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderBottomWidth: 1,
    borderBottomColor: color.divider,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  rowPress: {
    minHeight: 48,
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderBottomWidth: 1,
    borderBottomColor: color.divider,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  rowInner: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  name: {fontFamily: font.semibold, fontSize: 15, color: color.ink},
  sub: {
    fontFamily: font.regular,
    fontSize: 11,
    color: color.n700,
    fontVariant: ['tabular-nums'],
  },
  total: {
    fontFamily: font.extraBold,
    fontSize: 17,
    color: color.ink,
    fontVariant: ['tabular-nums'],
  },
  racks: {
    fontFamily: font.regular,
    fontSize: 10,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: color.n700,
  },
  empty: {
    padding: 18,
    fontFamily: font.regular,
    fontSize: 13,
    color: color.n700,
  },
});
