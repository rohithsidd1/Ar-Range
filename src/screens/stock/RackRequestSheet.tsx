import React, {useState} from 'react';
import {Pressable, View} from 'react-native';

import type {Rack, RackRequestScope} from '../../store/types';
import {useTheme} from '../../theme';
import {space} from '../../theme/tokens';
import {
  BottomSheet,
  Card,
  ChipRow,
  Field,
  PrimaryButton,
  Stack,
} from '../../ui/primitives';
import {T} from '../../ui/T';
import {pressedStyle, rippleFor} from '../../platform';
import {useStrings} from '../../i18n/useStrings';

/**
 * `Rack full? Request another rack` — the sheet it opens.
 *
 * The picker is out of racks for this item, so the FM asks a manager to link
 * one: a reason, whether the link is for this sheet only or permanent, and an
 * optional proposed rack chosen from the racks the item is NOT already linked
 * to. SEND hands the three to `request_rack`; the server owns the pending
 * uniqueness, so a second send for the same item and scope is refused with
 * `ALREADY_RAISED`.
 *
 * The sheet closes on success — the editor stays on screen with the waiting
 * caption, because the line still cannot be added until the request is
 * approved or another linked rack is chosen.
 */
export const RackRequestSheet = ({
  sku,
  remainingRacks,
  busy,
  onSubmit,
  onClose,
}: {
  sku: {id: string; name: string; barcode: string};
  remainingRacks: Rack[];
  busy: boolean;
  onSubmit: (input: {
    reason: string;
    scope: RackRequestScope;
    proposedRack: string | null;
  }) => Promise<string | null>;
  onClose: () => void;
}) => {
  const t = useStrings();
  const {color} = useTheme();
  const [reason, setReason] = useState('');
  const [scope, setScope] = useState<RackRequestScope>('one_time');
  const [proposed, setProposed] = useState<string | null>(null);
  const [error, setError] = useState('');
  const trimmed = reason.trim();

  const send = () => {
    if (busy || trimmed.length < 3) return;
    setError('');
    void (async () => {
      const err = await onSubmit({reason: trimmed, scope, proposedRack: proposed});
      if (err) setError(err);
    })();
  };

  return (
    <BottomSheet title={t('rackRequestTitle')} onClose={onClose} detents={['content', 'full']}>
      <Stack gap="x4">
        <Card gapless>
          <Stack gap="x2">
            <T v="h3" numberOfLines={2}>
              {sku.name}
            </T>
            <T v="caption" color="secondary" numberOfLines={2}>
              {sku.barcode}
            </T>
          </Stack>
        </Card>

        <Field
          label={t('rackRequestReason')}
          value={reason}
          onChange={v => {
            setReason(v);
            setError('');
          }}
          placeholder={t('rackRequestReasonPlaceholder')}
        />

        <Stack gap="x2">
          <T v="caption" color="secondary">
            {t('rackRequestScope')}
          </T>
          <ChipRow
            items={[
              {label: t('rackScopeSheet'), value: 'one_time'},
              {label: t('rackScopeAlways'), value: 'permanent'},
            ]}
            selected={scope}
            onSelect={v => setScope(v as RackRequestScope)}
          />
        </Stack>

        {remainingRacks.length > 0 ? (
          <Stack gap="x2">
            <T v="caption" color="secondary">
              {t('rackRequestProposed')}
            </T>
            <View style={row}>
              {remainingRacks.map(r => {
                const on = r.id === proposed;
                return (
                  <Pressable
                    key={r.id}
                    onPress={() => setProposed(on ? null : r.id)}
                    accessibilityRole="button"
                    accessibilityLabel={r.code}
                    accessibilityState={{selected: on}}
                    android_ripple={rippleFor('pill', color.divider)}
                    style={state => [
                      chip,
                      {
                        backgroundColor: on ? color.ink : color.paper,
                        borderColor: on ? color.ink : color.divider,
                      },
                      pressedStyle('pill')(state),
                    ]}>
                    <T v="btn" color={on ? 'inverse' : 'primary'} numberOfLines={2}>
                      {r.code}
                    </T>
                  </Pressable>
                );
              })}
            </View>
          </Stack>
        ) : null}

        {error ? <T v="caption" color="bad">{error}</T> : null}

        <PrimaryButton
          label={t('rackRequestSend')}
          onPress={send}
          busy={busy}
          disabled={busy || trimmed.length < 3}
        />
      </Stack>
    </BottomSheet>
  );
};

const row = {
  flexDirection: 'row' as const,
  flexWrap: 'wrap' as const,
  gap: space.x2,
};

const chip = {
  minWidth: 101,
  minHeight: 48,
  borderRadius: 999,
  borderWidth: 1,
  alignItems: 'center' as const,
  justifyContent: 'center' as const,
  paddingHorizontal: space.x2,
};
