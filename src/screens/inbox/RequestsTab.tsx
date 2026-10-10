import React from 'react';
import {FlatList, RefreshControl, View} from 'react-native';

import type {CatalogRequest} from '../../store/types';
import {useLiveReload} from '../../store/useCloudRefresh';
import {useTheme} from '../../theme';
import {space} from '../../theme/tokens';
import {
  Card,
  EmptyState,
  OfflineState,
  Pill,
  PrimaryButton,
} from '../../ui/primitives';
import {SkuThumb} from '../../ui/scan/CatalogPicker';
import {T} from '../../ui/T';
import {useLayout} from '../../ui/responsive';
import {refreshControlProps, scrollDefaults} from '../../platform';
import {atTime, content, SkeletonRows} from './shared';
import {useStrings} from '../../i18n/useStrings';

/**
 * `24 — Requests` and its three states.
 *
 * The row is what the manager approves from, so it carries the whole request
 * — name, barcode, who asked and when, and the pack — with the two actions
 * in a two-up under the card. Tapping the card opens the review panel
 * (`24 — Approve`); the two pills act without opening it, because refusing a
 * request should not need a form filled first.
 */
export const RequestsTab: React.FC<{
  live: ReturnType<typeof useLiveReload>;
  requests: CatalogRequest[];
  onOpenRequest: (id: string) => void;
  onApprove: (request: CatalogRequest) => void;
  onReject: (request: CatalogRequest) => void;
}> = ({live, requests, onOpenRequest, onApprove, onReject}) => {
  const t = useStrings();
  const {color} = useTheme();
  const {gutter} = useLayout();

  if (live.failed && requests.length === 0) {
    return (
       <OfflineState synced={`${t('inboxSynced')} ${live.clock}`} onRetry={live.onReload} />
    );
  }

  return (
    <FlatList
      data={requests}
      renderItem={({item}) => (
        <React.Fragment>
          <Card gapless onPress={() => onOpenRequest(item.id)}>
            <View style={row}>
              <SkuThumb uri={null} name={item.name} size={48} />
              <View style={grow}>
                <T v="h3" numberOfLines={2}>
                  {item.name}
                </T>
                 <T v="caption" color="secondary" numberOfLines={2}>
                  {item.barcode}
                </T>
                <View style={tagRow}>
                   <Pill text={t('inboxNewTag')} tone="in" />
                   <T v="caption" color="secondary" numberOfLines={2}>
                    {`${item.requestedByName}, ${atTime(item.createdAt)}`}
                  </T>
                </View>
              </View>
              <View style={trailing}>
                 <T v="caption" color="secondary" numberOfLines={2}>
                   {t('inboxPerBoxFmt', {n: item.packQty.toLocaleString('en-IN')})}
                </T>
              </View>
            </View>
          </Card>
          <View style={actions}>
            <View style={cell}>
              <PrimaryButton
                variant="destructive"
                 label={t('inboxReject')}
                onPress={() => onReject(item)}
              />
            </View>
            <View style={cell}>
              <PrimaryButton
                 label={t('inboxApprove')}
                icon="check"
                onPress={() => onApprove(item)}
              />
            </View>
          </View>
        </React.Fragment>
      )}
      keyExtractor={(_, i) => `requests-${i}`}
      initialNumToRender={12}
      windowSize={7}
      {...scrollDefaults}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={content(gutter)}
      ListEmptyComponent={
        live.busy ? (
          <SkeletonRows />
        ) : (
           <EmptyState icon="circle-check" title={t('inboxNoRequests')} />
        )
      }
      refreshControl={
        <RefreshControl
          {...refreshControlProps(color, live.busy)}
          onRefresh={live.onReload}
        />
      }
    />
  );
};

const row = {
  flexDirection: 'row' as const,
  alignItems: 'center' as const,
  gap: space.x3,
};
const grow = {flex: 1, minWidth: 0};
const tagRow = {
  flexDirection: 'row' as const,
  alignItems: 'center' as const,
  gap: space.x2,
  paddingTop: space.x2,
};
const trailing = {flexShrink: 0};
/** The two-up the frame puts under the card, not inside it. */
const actions = {
  flexDirection: 'row' as const,
  gap: space.x3,
  paddingBottom: space.x2,
};
const cell = {flex: 1, minWidth: 0};
