import React from 'react';
import {FlatList, RefreshControl} from 'react-native';

import {useLiveReload} from '../../store/useCloudRefresh';
import type {CatalogRequest} from '../../store/types';
import {useTheme} from '../../theme';
import {space} from '../../theme/tokens';
import {Card, EmptyState, Row, Stack} from '../../ui/primitives';
import {useLayout} from '../../ui/responsive';
import {T} from '../../ui/T';
import {RecentSection} from './RecentSection';
import {atTime} from './shared';
import {scrollDefaults} from '../../platform';

export const RequestsTab: React.FC<{
  live: ReturnType<typeof useLiveReload>;
  requests: CatalogRequest[];
  showRecent: boolean;
  onOpenRequest: (id: string) => void;
}> = ({live, requests, showRecent, onOpenRequest}) => {
  const {color} = useTheme();
  const {gutter} = useLayout();

  return (
    <FlatList
      data={requests}
      renderItem={({item: request}) => (
        <Card gapless onPress={() => onOpenRequest(request.id)}>
          <Row
            title={request.name}
            sub={[
              request.barcode,
              `SKU ${request.skuCode} · pack ${request.packQty}`,
              `by ${request.requestedByName} · ${atTime(request.createdAt)}`,
            ]
              .filter(Boolean)
              .join(' · ')}
          />
        </Card>
      )}
      keyExtractor={(_, index) => `requests-${index}`}
      initialNumToRender={12}
      windowSize={7}
      {...scrollDefaults}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{paddingHorizontal: gutter, paddingBottom: space.x6}}
      ListEmptyComponent={
        <EmptyState
          icon="inbox"
          title="No pending requests"
          body="Requests from the floor land here for approval."
        />
      }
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

void Stack;
void T;