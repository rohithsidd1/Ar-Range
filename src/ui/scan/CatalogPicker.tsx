import React, {useState} from 'react';
import {FlatList, Image, View} from 'react-native';

import type {Sku} from '../../store/types';
import {useTheme} from '../../theme';
import {space} from '../../theme/tokens';
import {
  Card,
  EmptyState,
  Numeral,
  Row,
  SearchField,
  SectionHeader,
  Stack,
} from '../primitives';
import {SkuPhoto} from '../SkuPhoto';
import {T} from '../T';
import {hit} from '../../utils/search';
import {scrollDefaults} from '../../platform/scroll';

/**
 * Square item thumb. Kept for the picker surfaces (rebuilt in
 * Prompt 20); the staff flows use <SkuPhoto> with a real sku.
 */
export const SkuThumb: React.FC<{
  uri: string | null;
  name: string;
  size: number;
}> = ({uri, name, size}) => {
  const {color} = useTheme();
  const letter = (name[0] || '?').toUpperCase();
  if (uri) {
    return <Image source={{uri}} style={{width: size, height: size, backgroundColor: color.n200}} />;
  }
  return (
    <View
      style={{
        width: size,
        height: size,
        backgroundColor: color.n200,
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      <T v={size >= 64 ? 'h1' : 'h3'} color="secondary">
        {letter}
      </T>
    </View>
  );
};

export const CatalogPicker: React.FC<{
  skus: Sku[];
  onPick: (sku: Sku) => void;
  /** Units / available shown trailing. */
  right: (sku: Sku) => number;
  rightSub?: (sku: Sku) => string | null;
  title?: string;
  emptyText?: string;
  ListHeaderComponent?: React.ReactNode;
  refreshControl?: React.ReactElement;
  contentContainerStyle?: object;
}> = ({
  skus,
  onPick,
  right,
  rightSub,
  title,
  emptyText,
  ListHeaderComponent,
  refreshControl,
  contentContainerStyle,
}) => {
  const [query, setQuery] = useState('');
  const rows = skus.filter(s => hit(query, s.name, s.barcode, s.code));

  return (
    <FlatList
      data={rows}
      renderItem={({item}) => (
        <Card gapless onPress={() => onPick(item)}>
          <Row
            leading={<SkuPhoto sku={item} size={44} />}
            title={item.name}
            sub={`${item.barcode} · pack ${item.pack}`}
            trailing={
              <View style={styles.trailing}>
                <Numeral value={right(item)} unit="units" />
                {rightSub ? (
                  <T v="caption" color="secondary" align="right">
                    {rightSub(item)}
                  </T>
                ) : null}
              </View>
            }
          />
        </Card>
      )}
      keyExtractor={s => s.id}
      initialNumToRender={12}
      windowSize={7}
      {...scrollDefaults}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={contentContainerStyle}
      ListHeaderComponent={
        <Stack gap="x3">
          {ListHeaderComponent}
          <SectionHeader title={title || 'Catalog'} />
          <SearchField
            value={query}
            onChange={setQuery}
            placeholder="Search name, barcode or SKU"
          />
        </Stack>
      }
      ListEmptyComponent={
        <EmptyState
          icon="boxes"
          title="No items match"
          body={emptyText || 'Scan a box to add it.'}
        />
      }
      refreshControl={refreshControl}
    />
  );
};

const styles = {
  trailing: {alignItems: 'flex-end' as const, gap: space.x1},
};