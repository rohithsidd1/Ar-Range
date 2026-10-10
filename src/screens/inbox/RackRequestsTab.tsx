import React from 'react';
import {View} from 'react-native';

import type {Rack, RackRequest} from '../../store/types';
import {useStrings} from '../../i18n/useStrings';
import {space} from '../../theme/tokens';
import {Card, Pill, RackTag, Stack} from '../../ui/primitives';
import {T} from '../../ui/T';
import {SkuThumb} from '../../ui/scan/CatalogPicker';
import {atTime} from './shared';

/**
 * `24 — Racks` — the allocate_rack holder's queue of rack requests.
 *
 * One row per pending request: the item, who asked and when, the scope, the
 * reason they gave, the racks the item is already linked to, and the rack
 * they proposed. Nothing here is actionable from the row — the panel is,
 * because an approval writes a catalog link or a sheet override.
 */
export const RackRequestRow = ({
  request,
  linkedRacks,
  proposedRack,
  onPress,
}: {
  request: RackRequest;
  linkedRacks: Rack[];
  proposedRack: Rack | null;
  onPress: () => void;
}) => {
  const t = useStrings();
  return (
    <Card gapless onPress={onPress}>
      <View style={row}>
        <SkuThumb uri={null} name={request.skuName} size={48} />
        <View style={grow}>
          <T v="h3" numberOfLines={2}>
            {request.skuName}
          </T>
          <T v="caption" color="secondary" numberOfLines={2}>
            {`${request.requesterName}, ${atTime(request.createdAt)}`}
          </T>
          <T v="body" numberOfLines={3}>
            {request.reason}
          </T>
          <Stack gap="x2" direction="row" style={tags}>
            <Pill
              text={t(
                request.scope === 'one_time' ? 'rackScopeSheet' : 'rackScopeAlways',
              )}
              tone={request.scope === 'one_time' ? 'warn' : 'in'}
            />
            {proposedRack ? <RackTag code={proposedRack.code} /> : null}
          </Stack>
          {linkedRacks.length > 0 ? (
            <Stack gap="x2" direction="row" style={tags}>
              {linkedRacks.map(r => (
                <RackTag key={r.id} code={r.code} />
              ))}
            </Stack>
          ) : (
            <T v="caption" color="secondary">
              {t('invNoLinkedRacks')}
            </T>
          )}
        </View>
      </View>
    </Card>
  );
};

const row = {
  flexDirection: 'row' as const,
  alignItems: 'flex-start' as const,
  gap: space.x3,
};
const grow = {flex: 1, minWidth: 0, gap: space.x2};
const tags = {paddingTop: 2};
