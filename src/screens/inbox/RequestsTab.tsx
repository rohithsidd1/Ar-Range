import React from 'react';
import {FlatList, Platform, Pressable, RefreshControl, Text, View} from 'react-native';

import {useLiveReload} from '../../store/useCloudRefresh';
import type {CatalogRequest} from '../../store/types';
import {useTheme, useThemedStyles} from '../../theme';
import {Kicker} from '../../ui/primitives';
import {atTime, makeStyles} from './shared';
import {RecentSection} from './RecentSection';

export const RequestsTab: React.FC<{
  live: ReturnType<typeof useLiveReload>;
  requests: CatalogRequest[];
  showRecent: boolean;
  onOpenRequest: (id: string) => void;
}> = ({live, requests, showRecent, onOpenRequest}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);

  const renderItem = ({item: request}: {item: CatalogRequest}) => (
    <Pressable
      key={request.id}
      onPress={() => onOpenRequest(request.id)}
      style={({pressed}) => [
        styles.row,
        pressed && {backgroundColor: color.n200},
      ]}>
      <View style={styles.rowMain}>
        <Text style={styles.barcode}>{request.barcode}</Text>
        <Text style={styles.name} numberOfLines={1}>
          {request.name}
        </Text>
        <Text style={styles.meta}>
          SKU {request.skuCode} · pack {request.packQty}
        </Text>
        <Text style={styles.meta}>
          by {request.requestedByName} · {atTime(request.createdAt)}
        </Text>
      </View>
      <Text style={styles.chev}>›</Text>
    </Pressable>
  );

  return (
    <FlatList
      data={requests}
      renderItem={renderItem}
      keyExtractor={(_, index) => `requests-${index}`}
      initialNumToRender={12}
      windowSize={7}
      removeClippedSubviews={Platform.OS === 'android'}
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={<Kicker pad>{`Item requests · ${requests.length}`}</Kicker>}
      ListEmptyComponent={<Text style={styles.empty}>No pending requests.</Text>}
      ListFooterComponent={showRecent ? <RecentSection /> : null}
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
  );
};
