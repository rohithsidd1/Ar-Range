import React from 'react';
import {View} from 'react-native';

import {useTheme, useThemedStyles, type Colors} from '../../theme';
import {layout, slots, space, type TextTone} from '../../theme/tokens';
import {Icon} from '../../ui/Icon';
import {Card, FillBar, Pill, Skeleton} from '../../ui/primitives';
import {T} from '../../ui/T';
import {racksStrings as s} from './strings';

/**
 * The rack card of `8 — List`: the code over its item count on the left, the
 * unit total and the chevron on the right, and the fill gauge with its word
 * and its tags on the second line.
 *
 * The unit total carries the quantity state, which is not the same thing as
 * the gauge's level: the frame prints 2,400 units in ink on a rack whose
 * gauge is red and Full, and 0 units in red on an Empty one. So the tone
 * follows the count and the level together, never the level alone.
 */
export const rackUnitTone = (units: number, level: number): TextTone =>
  units <= 0 ? 'bad' : level === 1 ? 'warn' : 'primary';

export const RackListCard = ({
  code,
  items,
  units,
  level,
  reserved,
  incoming,
  onPress,
}: {
  code: string;
  items: number;
  units: number;
  level: 0 | 1 | 2 | 3 | 4;
  reserved: number;
  incoming: number;
  onPress: () => void;
}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const tone = rackUnitTone(units, level);
  return (
    <Card onPress={onPress} chevron={false}>
      <View style={styles.row}>
        <View style={styles.main}>
          <T v="h3" numberOfLines={1}>
            {code}
          </T>
          <View style={styles.captionRow}>
            <T v="caption" color="secondary" numberOfLines={1}>
              {items > 0 ? s.items(items) : s.noItems}
            </T>
          </View>
          <View style={styles.tagRow}>
            <FillBar level={level} showWord />
            {reserved > 0 ? <Pill text={s.reserved} tone="warn" /> : null}
            {incoming > 0 ? <Pill text={s.incoming} tone="in" /> : null}
          </View>
        </View>
        <View style={styles.trail}>
          <T v="amount" color={tone} numeric numberOfLines={1}>
            {units.toLocaleString('en-IN')}
          </T>
          <T v="caption" color={tone} numberOfLines={1}>
            {s.units}
          </T>
          <Icon name="chevron-right" size={20} color={color.n600} />
        </View>
      </View>
    </Card>
  );
};

/**
 * The loading card of `8 — Loading`: the same card box with three sunken
 * blocks on the left and a fourth on the right, so the list does not jump
 * when the rows arrive.
 */
export const RackSkeletonCard = () => {
  const styles = useThemedStyles(makeStyles);
  return (
    <Card>
      <View style={styles.row}>
        <View style={styles.skeletonCol}>
          <Skeleton h={22} w="60%" />
          <Skeleton h={18} w="40%" />
          <Skeleton h={24} w="30%" />
        </View>
        <Skeleton h={22} w={56} />
      </View>
    </Card>
  );
};

/**
 * The summary card of the detail and labels frames — one bordered card with
 * columns of a 13/18 label over a 16/22 value and a 13/18 unit, the columns
 * 12 apart and sharing their rows. `9 — Rack detail` draws three of them
 * (Items, Reserved, Incoming); `12 — All labels` draws two (Labels, Pages).
 */
export const SummaryCard = ({
  columns,
}: {
  columns: Array<{label: string; value: string; unit?: string; tone?: TextTone}>;
}) => {
  const styles = useThemedStyles(makeStyles);
  // `gapless`: the frames put these cards in a column that already has the
  // 10 gap, so the card's own bottom margin would double it.
  return (
    <Card gapless>
      <View style={styles.summaryRow}>
        {columns.map(c => (
          <View key={c.label} style={styles.summaryCol}>
            <View style={styles.summaryLabelRow}>
              <T v="caption" color="secondary" numberOfLines={1}>
                {c.label}
              </T>
            </View>
            <View style={styles.summaryValueRow}>
              <T v="amount" color={c.tone ?? 'primary'} numeric numberOfLines={1}>
                {c.value}
              </T>
              {c.unit ? (
                <T v="caption" color={c.tone ?? 'secondary'} numberOfLines={1}>
                  {c.unit}
                </T>
              ) : null}
            </View>
          </View>
        ))}
      </View>
    </Card>
  );
};

/** The value + unit pair the frames set on one baseline, 6 apart. */
export const ValueUnit = ({
  value,
  unit,
  tone = 'primary',
}: {
  value: string;
  unit: string;
  tone?: TextTone;
}) => {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.valueUnit}>
      <T v="amount" color={tone} numeric numberOfLines={1}>
        {value}
      </T>
      <T v="caption" color={tone} numberOfLines={1}>
        {unit}
      </T>
    </View>
  );
};

const makeStyles = (_color: Colors) => ({
  row: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    gap: space.x3,
    minWidth: 0,
  },
  main: {flex: 1, minWidth: 0},
  /** The caption sits on its own fixed 18 row so the gauges line up. */
  captionRow: {height: slots.statLabel, justifyContent: 'center' as const},
  tagRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    flexWrap: 'wrap' as const,
    gap: space.x2,
    minHeight: slots.tagRow,
    marginTop: slots.tagGapAbove,
  },
  /** Trailing group: the quantity and its unit on one baseline, chevron 8
   *  to their right — the frame's `data-trail` block. */
  trail: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'flex-end' as const,
    gap: space.x2,
    flexShrink: 0,
  },
  valueUnit: {flexDirection: 'row' as const, alignItems: 'baseline' as const, gap: 6},
  skeletonCol: {flex: 1, gap: layout.scanRowGap, minWidth: 0},
  summaryRow: {flexDirection: 'row' as const, alignItems: 'flex-start' as const, gap: space.x3},
  summaryCol: {flex: 1, gap: space.x1, minWidth: 0},
  summaryLabelRow: {height: slots.summaryLabel, justifyContent: 'center' as const},
  summaryValueRow: {
    height: slots.summaryValue,
    flexDirection: 'row' as const,
    alignItems: 'baseline' as const,
    gap: 6,
  },
});
