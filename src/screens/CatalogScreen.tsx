import React, {useState} from 'react';
import {Pressable, Text, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {useApp} from '../store/AppStore';
import {font, useTheme, useThemedStyles, type Colors} from '../theme';
import {PrimaryButton, Screen, SearchBar} from '../ui/primitives';
import {SkuPhoto} from '../ui/SkuPhoto';
import {hit} from '../utils/search';

type Props = NativeStackScreenProps<RootStackParamList, 'Catalog'>;

export const CatalogScreen = ({navigation}: Props) => {
  const app = useApp();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [q, setQ] = useState('');
  const rows = app.skus.filter(s => hit(q, s.name, s.barcode, s.code));

  return (
    <Screen
      title="Catalog"
      sub={`${app.skus.length} items`}
      live
      onBack={() => navigation.goBack()}>
      <SearchBar
        value={q}
        onChangeText={setQ}
        placeholder="Search name, barcode or SKU"
      />
      {rows.map(s => {
        const total = app.totalOf(s.code);
        const racks = app.racksWith(s.code).length;
        const incoming = app.racks.reduce(
          (n, r) => n + (app.stock[r.code]?.[s.code]?.incoming || 0),
          0,
        );
        return (
          <Pressable
            key={s.code}
            onPress={() => navigation.navigate('Sku', {code: s.code})}
            style={({pressed}) => [
              styles.row,
              pressed && {backgroundColor: color.n200},
            ]}>
            <SkuPhoto sku={s} size={40} />
            <View style={{flex: 1, minWidth: 0}}>
              <Text style={styles.name}>{s.name}</Text>
              <Text style={styles.sub}>
                {s.barcode} · {s.code} · pack {s.pack}
                {incoming > 0 ? ` · ${incoming} incoming` : ''}
              </Text>
            </View>
            <View style={{alignItems: 'flex-end'}}>
              <Text style={styles.total}>{total}</Text>
              <Text style={styles.racks}>
                {racks} {racks === 1 ? 'rack' : 'racks'}
              </Text>
            </View>
          </Pressable>
        );
      })}
      {rows.length === 0 ? (
        <Text style={styles.empty}>
          {q ? 'No items match.' : 'Catalog is empty. Create on first inward scan, or add an item here.'}
        </Text>
      ) : null}
      {app.can('create_sku') ? (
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
      ) : null}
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
