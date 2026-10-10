import React from 'react';
import {FlatList, RefreshControl, View} from 'react-native';

import type {Rack, RackRequest} from '../../store/types';
import {useAppData} from '../../store/AppStore';
import {useLiveReload} from '../../store/useCloudRefresh';
import {useTheme} from '../../theme';
import {space} from '../../theme/tokens';
import {EmptyState, PrimaryButton} from '../../ui/primitives';
import {useLayout} from '../../ui/responsive';
import {refreshControlProps, scrollDefaults} from '../../platform';
import {content, SkeletonRows} from './shared';
import {RackRequestRow} from './RackRequestsTab';
import {useStrings} from '../../i18n/useStrings';

/**
 * `24 — Racks` — the pending rack-request queue. Rows open the panel; the
 * two actions under a row act without opening it, the way `24 — Requests`
 * does, because declining a request should not need a form filled first.
 */
export const RacksTab: React.FC<{
  live: ReturnType<typeof useLiveReload>;
  requests: RackRequest[];
  racks: Rack[];
  onOpenRequest: (id: string) => void;
  onApprove: (request: RackRequest) => void;
  onReject: (request: RackRequest) => void;
}> = ({live, requests, racks, onOpenRequest, onApprove, onReject}) => {
  const t = useStrings();
  const app = useAppData();
  const {color} = useTheme();
  const {gutter} = useLayout();

  if (live.failed && requests.length === 0) {
    return <View style={content(gutter)} />;
  }

  return (
    <FlatList
      data={requests}
      renderItem={({item}) => (
        <React.Fragment>
          <RackRequestRow
            request={item}
            linkedRacks={app.racksFor(item.skuId)}
            proposedRack={
              item.proposedRackId
                ? racks.find(r => r.id === item.proposedRackId) ?? null
                : null
            }
            onPress={() => onOpenRequest(item.id)}
          />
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
      keyExtractor={(_, i) => `rack-requests-${i}`}
      initialNumToRender={12}
      windowSize={7}
      {...scrollDefaults}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={content(gutter)}
      ListEmptyComponent={
        live.busy ? (
          <SkeletonRows />
        ) : (
          <EmptyState icon="warehouse" title={t('inboxNoRackRequests')} />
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

/** The two-up the frame puts under the card, not inside it. */
const actions = {
  flexDirection: 'row' as const,
  gap: space.x3,
  paddingBottom: space.x2,
};
const cell = {flex: 1, minWidth: 0};
