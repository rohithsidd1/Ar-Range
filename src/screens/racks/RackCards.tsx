import React from 'react';
import {View} from 'react-native';

import {useThemedStyles, type Colors} from '../../theme';
import {layout, slots, space, type TextTone} from '../../theme/tokens';
import {Card, FillBar, Pill, Skeleton} from '../../ui/primitives';
import {T} from '../../ui/T';
import {useStrings} from '../../i18n/useStrings';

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
  const t = useStrings();
  const styles = useThemedStyles(makeStyles);
  const tone = rackUnitTone(units, level);
  return (
    <Card onPress={onPress}>
      <View style={styles.row}>
        {/*
          TWO COLUMNS, the shape the sheets card settled on: what the thing IS on
          the left, what it HOLDS on the right.

          The gauge stays on the left under the caption because it is a graphic
          that measures the whole rack, not a fact about it — put it in the right
          column beside the count and it loses the width it needs to read as a
          bar. The reserved and incoming pills are facts about the rack, so they
          cross to the right and sit under the count, up against the card's edge.
        */}
        <View style={styles.main}>
           <T v="h3" numberOfLines={2}>
            {code}
          </T>
          <View style={styles.captionRow}>
             <T v="caption" color="secondary" numberOfLines={2}>
               {items > 0 ? t('racksItemsFmt', {n: items}) : t('racksNoItems')}
            </T>
          </View>
          <View style={styles.gaugeRow}>
            <FillBar level={level} showWord />
          </View>
        </View>
        <View style={styles.side}>
          <View style={styles.valueUnit}>
             <T v="amount" color={tone} numeric numberOfLines={2}>
              {units.toLocaleString('en-IN')}
            </T>
             <T v="caption" color={tone} numberOfLines={2}>
               {t('units')}
            </T>
          </View>
          {reserved > 0 || incoming > 0 ? (
            <View style={styles.tagRow}>
               {reserved > 0 ? <Pill text={t('racksReserved')} tone="warn" /> : null}
               {incoming > 0 ? <Pill text={t('racksIncoming')} tone="in" /> : null}
            </View>
          ) : null}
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
               <T v="caption" color="secondary" numberOfLines={2}>
                {c.label}
              </T>
            </View>
            <View style={styles.summaryValueRow}>
               <T v="amount" color={c.tone ?? 'primary'} numeric numberOfLines={2}>
                {c.value}
              </T>
              {c.unit ? (
                 <T v="caption" color={c.tone ?? 'secondary'} numberOfLines={2}>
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
       <T v="amount" color={tone} numeric numberOfLines={2}>
        {value}
      </T>
       <T v="caption" color={tone} numberOfLines={2}>
        {unit}
      </T>
    </View>
  );
};

const makeStyles = (_color: Colors) => ({
  row: {
    flexDirection: 'row' as const,
    alignItems: 'flex-start' as const,
    justifyContent: 'space-between' as const,
    gap: space.x3,
    minWidth: 0,
  },
  /**
   * The text column's own gap, which it did not have.
   *
   * Title, caption and tag row are three separate pieces of information, and
   * two of the three gaps between them were 0: the caption sat directly under
   * the title while the tag row got `tagGapAbove` below it. Uneven like that,
   * and with the caption on an 18-high centred row, the card read as one dense
   * block — a title and a caption so close they looked like one two-line title.
   *
   * `space.x2` is what the tag row was already getting, so the rhythm is now
   * even: 8, 8. `tagRow` no longer carries a margin of its own for exactly this
   * reason — with the gap here it would be 16 below the caption.
   */
  main: {flex: 1, minWidth: 0, gap: space.x2},
  /** The caption sits on its own fixed 18 row so the gauges line up. */
  captionRow: {minHeight: slots.statLabel, justifyContent: 'center' as const},
  /**
   * The gauge's own row, on the left, and `alignItems: 'flex-start'` on it.
   *
   * The row measures the whole rack, so it keeps the left column's width rather
   * than competing with the count for it — and that width is exactly why the
   * level has to be pinned to the START of it. `FillBar` centres its own
   * segments and its word (`fillWrap: alignItems: 'center'`), which is right
   * where it IS a centred object — a rack tile, the header gauge — and wrong
   * here: in a row that stretches, `Low`'s eight segments sat in the middle of a
   * 250 px column while the code above them started at the card's own padding.
   * The gauge was the one thing in the card that lined up with nothing.
   *
   * As a row item in the old `tagRow` it was content-sized, which hid all of it.
   */
  gaugeRow: {
    minHeight: slots.tagRow,
    justifyContent: 'center' as const,
    alignItems: 'flex-start' as const,
  },
  /** RIGHT column: the count, then the tags under it, both on the card's edge. */
  side: {
    alignItems: 'flex-end' as const,
    gap: space.x2,
    flexShrink: 0,
    maxWidth: '60%',
  },
  /** In the right column now, so a wrapped second line is right-aligned too. */
  tagRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'flex-end' as const,
    flexWrap: 'wrap' as const,
    gap: space.x2,
    minHeight: slots.tagRow,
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
  summaryLabelRow: {minHeight: slots.summaryLabel, justifyContent: 'center' as const},
  summaryValueRow: {
    minHeight: slots.summaryValue,
    flexDirection: 'row' as const,
    alignItems: 'baseline' as const,
    gap: 6,
  },
});
