import React, {useState} from 'react';
import {FlatList, Image, Platform, Pressable, Text, View} from 'react-native';

import type {Sku} from '../../store/types';
import {font, useThemedStyles, type Colors} from '../../theme';
import {Kicker, SearchBar} from '../primitives';
import {hit} from '../../utils/search';

export const SkuThumb: React.FC<{
  uri: string | null;
  name: string;
  size: number;
}> = ({uri, name, size}) => {
  const styles = useThemedStyles(makeThumbStyles(size));
  if (uri) {
    return <Image source={{uri}} style={styles.thumb} />;
  }
  return (
    <View style={styles.thumbFallback}>
      <Text style={styles.thumbLetter}>{(name[0] || '?').toUpperCase()}</Text>
    </View>
  );
};

const makeThumbStyles = (size: number) => (color: Colors) => ({
  thumb: {width: size, height: size, backgroundColor: color.n200},
  thumbFallback: {
    width: size,
    height: size,
    backgroundColor: color.n200,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  thumbLetter: {
    fontFamily: font.extraBold,
    fontSize: size >= 64 ? 28 : 18,
    color: color.n700,
  },
});

export const CatalogPicker: React.FC<{
  skus: Sku[];
  photoOf: (sku: Sku) => string | null;
  onPick: (sku: Sku) => void;
  right: (sku: Sku) => number;
  rightSub?: (sku: Sku) => string | null;
  title?: string;
  emptyText?: string;
  ListHeaderComponent?: React.ReactNode;
  refreshControl?: React.ReactElement;
}> = ({
  skus,
  photoOf,
  onPick,
  right,
  rightSub,
  title,
  emptyText,
  ListHeaderComponent,
  refreshControl,
}) => {
  const styles = useThemedStyles(makeStyles);
  const [query, setQuery] = useState('');
  const rows = skus.filter(s => hit(query, s.name, s.barcode, s.code));

  const renderRow = ({item}: {item: Sku}) => {
    const sub = rightSub ? rightSub(item) : null;
    return (
      <Pressable
        onPress={() => onPick(item)}
        style={({pressed}) => [styles.row, pressed && styles.rowPressed]}>
        <SkuThumb uri={photoOf(item)} name={item.name} size={40} />
        <View style={styles.main}>
          <Text style={styles.name} numberOfLines={1}>
            {item.name}
          </Text>
          <Text style={styles.sub}>
            {item.barcode} · pack {item.pack}
          </Text>
        </View>
        <View style={styles.right}>
          <Text style={styles.total}>{right(item)}</Text>
          {sub ? <Text style={styles.totalSub}>{sub}</Text> : null}
        </View>
      </Pressable>
    );
  };

  return (
    <FlatList
      data={rows}
      renderItem={renderRow}
      keyExtractor={s => s.id}
      initialNumToRender={12}
      windowSize={7}
      removeClippedSubviews={Platform.OS === 'android'}
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={
        <>
          {ListHeaderComponent}
          <Kicker pad>{title || 'Catalog'}</Kicker>
          <SearchBar
            value={query}
            onChangeText={setQuery}
            placeholder="Search name, barcode or SKU"
          />
        </>
      }
      ListEmptyComponent={
        <Text style={styles.empty}>
          {emptyText || 'No items match. Scan a box to add it.'}
        </Text>
      }
      refreshControl={refreshControl}
    />
  );
};

const makeStyles = (color: Colors) => ({
  row: {
    minHeight: 48,
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderBottomWidth: 1,
    borderBottomColor: color.divider,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 12,
  },
  rowPressed: {backgroundColor: color.n200},
  main: {flex: 1, minWidth: 0},
  name: {fontFamily: font.semibold, fontSize: 15, color: color.ink},
  sub: {
    fontFamily: font.regular,
    fontSize: 11,
    color: color.n700,
    fontVariant: ['tabular-nums' as const],
  },
  right: {alignItems: 'flex-end' as const},
  total: {
    fontFamily: font.extraBold,
    fontSize: 17,
    color: color.ink,
    fontVariant: ['tabular-nums' as const],
  },
  totalSub: {
    fontFamily: font.regular,
    fontSize: 10,
    letterSpacing: 0.8,
    textTransform: 'uppercase' as const,
    color: color.n700,
    fontVariant: ['tabular-nums' as const],
  },
  empty: {
    padding: 18,
    fontFamily: font.regular,
    fontSize: 13,
    color: color.n700,
  },
});
