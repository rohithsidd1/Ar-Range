import React from 'react';
import {Pressable, View} from 'react-native';

import type {Sku} from '../../store/types';
import {useTheme} from '../../theme';
import {space} from '../../theme/tokens';
import {SkuPhoto} from '../../ui/SkuPhoto';
import {T} from '../../ui/T';
import {Icon} from '../../ui/Icon';
import {
  Card,
  EmptyState,
  FillBar,
  Pill,
  RoundButton,
  SectionHeader,
  Stack,
} from '../../ui/primitives';
import {pressedStyle, rippleFor, tapLight} from '../../platform';
import {useStrings} from '../../i18n/useStrings';

/** One rack holding the item, with everything its tile draws. */
export type RackCell = {
  code: string;
  level: 0 | 1 | 2 | 3 | 4;
  word: string;
  onHand: number;
  available: number;
  reserved: number;
  incoming: number;
  /** `Reserved on OUT-0016` — the sheet holding this rack's reservation. */
  reservedOn: string | null;
  /** The item is catalog-linked to this rack (§20). */
  linked: boolean;
};

/**
 * `21 — Rack tiles` (`design/renders/step8/21-rack-tiles.png`) — inline under
 * the caption row, not a sheet: once an item is identified the finder gives
 * way to its identity card and the racks follow.
 *
 * The tile is the whole decision, so it carries all of it: the code, the on
 * hand count, the fill gauge and its word, the amber `RESERVED` and blue
 * `INCOMING` tags, the sheet the reservation sits on, the available numeral
 * coloured by whether there is any, and the radio. A rack with nothing
 * available draws `0 available` in red and takes the 30 % the frames use for
 * everything else in the tile — except the on-hand line and the fill word,
 * which stay legible, because a dimmed "0" is exactly the row that has to be
 * read on a noisy floor.
 */
export const RackPickerPanel = ({
  sku,
  cells,
  selected,
  reservingSheets,
  onPick,
  onClose,
}: {
  sku: Sku;
  cells: RackCell[];
  selected: string | null;
  /** Outward sheets holding a reservation for this item. */
  reservingSheets: string[];
  onPick: (code: string) => void;
  /** Back to scanning: the tiles hold no input, so leaving needs no confirm. */
  onClose: () => void;
}) => {
  const t = useStrings();
  const onHand = cells.reduce((n, c) => n + c.onHand, 0);
  const available = cells.reduce((n, c) => n + c.available, 0);

  return (
    <Stack gap="x3">
      <Card>
        <View style={styles.row}>
          <SkuPhoto sku={sku} size={48} />
          <View style={styles.text}>
            <T v="h2" numberOfLines={2}>
              {sku.name}
            </T>
             <T v="caption" color="secondary" numberOfLines={2}>
              {sku.barcode}
            </T>
          </View>
          <RoundButton
            icon="x"
            label={t('close')}
            muted
            onPress={() => {
              onClose();
              tapLight();
            }}
          />
        </View>
      </Card>

      {available === 0 ? (
        <EmptyState
          icon="package"
           title={t(cells.length === 0 ? 'stockNotOnAnyRack' : 'stockAllReserved')}
           body={reservingSheets.length > 0 ? t('stockAllReservedFmt', {n: onHand.toLocaleString('en-IN'), sheets: reservingSheets.join(', ')}) : t('stockAllReservedOther', {n: onHand.toLocaleString('en-IN')})}
        />
      ) : (
        <>
           <SectionHeader title={t('stockTakeFrom')} />
          <Stack gap="x3">
            {cells.map(c => (
              <RackTile
                key={c.code}
                cell={c}
                selected={c.code === selected}
                onPress={() => {
                  onPick(c.code);
                  tapLight();
                }}
              />
            ))}
          </Stack>
        </>
      )}
    </Stack>
  );
};

/** One rack tile. Selected is ink; available is green; nothing is red. */
const RackTile = ({
  cell,
  selected,
  onPress,
}: {
  cell: RackCell;
  selected: boolean;
  onPress: () => void;
}) => {
  const t = useStrings();
  const {color} = useTheme();
  const dead = cell.available === 0;
  const availableTone = dead ? 'bad' : selected ? 'inverse' : 'ok';
  return (
    <Pressable
      onPress={dead ? undefined : onPress}
      disabled={dead}
      accessibilityRole="radio"
       accessibilityLabel={t('stockRackAvailFmt', {code: cell.code, avail: cell.available})}
      accessibilityState={{disabled: dead, checked: selected}}
      android_ripple={rippleFor('card', color.divider)}
      style={state => [
        styles.tile,
        {
          backgroundColor: selected ? color.ink : color.paper,
          borderColor: selected ? color.ink : color.divider,
        },
        pressedStyle('card')(state),
      ]}>
      <View style={styles.tileBody}>
        <View style={[styles.tileLeft, dead && !selected && styles.dim]}>
           <T v="h2" color={selected ? 'inverse' : 'primary'} numberOfLines={2}>
            {cell.code}
          </T>
          <T
            v="caption"
            color={selected ? 'inverse' : 'secondary'}
             numberOfLines={2}>
             {t('stockOnHandFmt', {n: cell.onHand.toLocaleString('en-IN')})}
          </T>
          <FillBar
            level={cell.level}
            showWord
            wordOverride={cell.word}
            onInk={selected}
          />
            {cell.reserved > 0 ? <Pill text={t('stockReserved')} tone="warn" /> : null}
            {cell.incoming > 0 ? <Pill text={t('racksIncoming')} tone="in" /> : null}
            <Pill
              text={t(cell.linked ? 'stockRackLinked' : 'stockRackElsewhere')}
              tone={cell.linked ? 'in' : 'neutral'}
            />
          {cell.reservedOn ? (
             <T v="caption" color="secondary" numberOfLines={2}>
               {t('stockReservedOnFmt', {number: cell.reservedOn})}
            </T>
          ) : null}
        </View>
        <View style={styles.tileRight}>
          <View style={styles.value}>
            <T v="amount" color={availableTone} numeric>
              {cell.available.toLocaleString('en-IN')}
            </T>
            <T v="caption" color={availableTone}>
               {t('invAvailableWord')}
            </T>
          </View>
          <Radio on={selected} />
        </View>
      </View>
    </Pressable>
  );
};

/** 24 disc: filled white with a check on ink, a hairline ring otherwise. */
const Radio = ({on}: {on: boolean}) => {
  const {color} = useTheme();
  return (
    <View
      style={[
        styles.radio,
        {
          backgroundColor: on ? color.paper : 'transparent',
          borderColor: on ? color.paper : color.divider,
        },
      ]}>
      {on ? <Icon name="check" size={16} color={color.ink} /> : null}
    </View>
  );
};

const styles = {
  row: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.x3,
  },
  text: {flex: 1, minWidth: 0},
  tile: {
    borderRadius: 20,
    borderWidth: 1,
    padding: space.x4,
  },
  tileBody: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.x3,
  },
  tileLeft: {
    flex: 1,
    minWidth: 0,
    gap: space.x2,
    alignItems: 'flex-start' as const,
  },
  tileRight: {
    flexShrink: 0,
    alignItems: 'flex-end' as const,
    justifyContent: 'center' as const,
    gap: space.x2,
  },
  value: {
    flexDirection: 'row' as const,
    alignItems: 'baseline' as const,
    gap: space.x2,
  },
  /** The frames' 30 % for a tile that has nothing to give. */
  dim: {opacity: 0.3},
  radio: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
};
