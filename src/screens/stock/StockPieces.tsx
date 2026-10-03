import React from 'react';
import {Pressable, View} from 'react-native';

import {useTheme} from '../../theme';
import {space} from '../../theme/tokens';
import {T} from '../../ui/T';
import {SectionHeader, Stack} from '../../ui/primitives';
import {pressedStyle, rippleFor} from '../../platform';
import {RequestedCard, UnknownCodeCard} from './StockStates';
import {stockStrings as s} from './strings';

/**
 * The pickers the `20 — *` and `21 — *` frames draw: 48 pills, the chosen one
 * ink, the rest white with a hairline ring, the label at 15/20 medium.
 *
 * Two screens need this row and the geometry is identical in both — the rack
 * chooser in the line editor and the free-picker chooser after `Done` — so it
 * is one component with a width that keeps the three-up the frames draw.
 */

/** `20 — Line editor`'s rack row. */
export const RackChips = ({
  codes,
  selected,
  onPick,
}: {
  codes: string[];
  selected: string;
  onPick: (code: string) => void;
}) => {
  const {color} = useTheme();
  return (
    <View style={row}>
      {codes.map(code => {
        const on = code === selected;
        return (
          <Pressable
            key={code}
            onPress={() => onPick(code)}
            accessibilityRole="button"
            accessibilityLabel={code}
            accessibilityState={{selected: on}}
            android_ripple={rippleFor('pill', color.divider)}
            style={({pressed}) => [
              chip,
              {
                backgroundColor: on ? color.ink : color.paper,
                borderColor: on ? color.ink : color.divider,
              },
              pressedStyle('pill')({pressed}),
            ]}>
            <T v="btn" color={on ? 'inverse' : 'primary'} numberOfLines={1}>
              {code}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
};

/** `20 — Done, assign`'s free-picker row, under its own section header. */
export const PickerChips = ({
  pickers,
  selected,
  onPick,
}: {
  pickers: Array<{userId: string; name: string}>;
  selected: string | null;
  onPick: (id: string) => void;
}) => {
  const {color} = useTheme();
  return (
    <Stack gap="x2">
      <SectionHeader title={s.freePickers} meta={`${pickers.length}`} />
      <View style={row}>
        {pickers.map(p => {
          const on = p.userId === selected;
          return (
            <Pressable
              key={p.userId}
              onPress={() => onPick(p.userId)}
              accessibilityRole="button"
              accessibilityLabel={p.name}
              accessibilityState={{selected: on}}
              android_ripple={rippleFor('pill', color.divider)}
              style={({pressed}) => [
                chip,
                {
                  backgroundColor: on ? color.ink : color.paper,
                  borderColor: on ? color.ink : color.divider,
                },
                pressedStyle('pill')({pressed}),
              ]}>
              <T v="btn" color={on ? 'inverse' : 'primary'} numberOfLines={1}>
                {p.name}
              </T>
            </Pressable>
          );
        })}
      </View>
    </Stack>
  );
};

/**
 * `20 — New barcode, FM` / `20 — New barcode, manager` / `20 — Requested`: the
 * inline cards a refused scan produces. Which action is offered is the
 * permission's decision — a manager may create the item, a floor manager may
 * only ask for it, and a role that may do neither gets Scan again alone.
 */
export const RefusalCard = ({
  code,
  at,
  requested,
  canCreateSku,
  canRequest,
  onPickItem,
  onScanAgain,
}: {
  code: string;
  at: string;
  /** Already asked for and waiting on a manager. */
  requested: boolean;
  canCreateSku: boolean;
  canRequest: boolean;
  onPickItem: (mode: 'create' | 'request') => void;
  onScanAgain: () => void;
}) => {
  if (requested) {
    return <RequestedCard at={at} onScanAgain={onScanAgain} />;
  }
  return (
    <UnknownCodeCard
      code={code}
      icon="tag"
      iconColor="bad"
      title={s.newBarcode}
      actionLabel={canCreateSku ? s.createItem : canRequest ? s.requestItem : null}
      onAction={() => onPickItem(canCreateSku ? 'create' : 'request')}
      onScanAgain={onScanAgain}
    />
  );
};

const row = {
  flexDirection: 'row' as const,
  flexWrap: 'wrap' as const,
  gap: space.x2,
};

/** 48 pills at the frames' 101 minimum, sixes side padding. */
const chip = {
  minWidth: 101,
  minHeight: 48,
  borderRadius: 999,
  borderWidth: 1,
  alignItems: 'center' as const,
  justifyContent: 'center' as const,
  paddingHorizontal: space.x2,
};
