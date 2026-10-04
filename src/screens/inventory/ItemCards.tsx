import React from 'react';
import {View} from 'react-native';

import {useTheme, useThemedStyles, type Colors} from '../../theme';
import {layout, slots, space, type PillTone, type TextTone} from '../../theme/tokens';
import {Icon} from '../../ui/Icon';
import {
  Card,
  FillBar,
  PhotoFrame,
  Pill,
  RackTag,
  Skeleton,
} from '../../ui/primitives';
import {T} from '../../ui/T';
import {invStrings as s} from './strings';

export type RackLine = {
  code: string;
  onHand: number;
  available: number;
  reserved: number;
  incoming: number;
  level: 0 | 1 | 2 | 3 | 4;
};

/**
 * The quantity state colour, and it is the same rule on every frame in this
 * group: red at nothing, amber under a quarter of what is on hand, green
 * otherwise. The word always travels with the number, so hue is never the
 * only signal.
 */
export const qtyTone = (available: number, onHand: number): TextTone =>
  available <= 0 ? 'bad' : available * 4 < onHand ? 'warn' : 'ok';

/**
 * The catalog card of `13 — List`, and the same card in `16 — On no rack` and
 * `16 — Arriving`: the 48 photo frame, the item name over its barcode, the
 * incoming tag, then the on-hand count and the chevron.
 */
export const SkuListCard = ({
  name,
  barcode,
  onHand,
  incoming,
  leading,
  onPress,
}: {
  name: string;
  barcode: string;
  onHand: number;
  incoming: number;
  leading?: React.ReactNode;
  onPress: () => void;
}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const tone = qtyTone(onHand, onHand);
  return (
    <Card onPress={onPress} chevron={false}>
      <View style={styles.row}>
        {leading ?? <PhotoFrame size={48} icon="package" />}
        <View style={styles.main}>
          <T v="h3" numberOfLines={2}>
            {name}
          </T>
          <View style={styles.captionRow}>
            <T v="caption" color="secondary" numberOfLines={1}>
              {barcode}
            </T>
          </View>
          {incoming > 0 ? (
            <View style={styles.tagRow}>
              <Pill text={s.filterIncoming} tone="in" />
            </View>
          ) : null}
        </View>
        <View style={styles.trail}>
          <View style={styles.valueUnit}>
            <T v="amount" color={tone} numeric numberOfLines={1}>
              {onHand.toLocaleString('en-IN')}
            </T>
            <T v="caption" color={tone} numberOfLines={1}>
              {s.onHandWord}
            </T>
          </View>
          <Icon name="chevron-right" size={20} color={color.n600} />
        </View>
      </View>
    </Card>
  );
};

/**
 * The count card of `14 — Item detail` and `16 — Found`: one bordered card
 * holding equal columns of a 13/18 label over a 16/22 value and its unit. The
 * columns share their rows so three of them line up.
 */
export const CountCard = ({
  columns,
}: {
  columns: Array<{label: string; value: number; tone?: TextTone}>;
}) => {
  const styles = useThemedStyles(makeStyles);
  return (
    <Card gapless>
      <View style={styles.countRow}>
        {columns.map(c => (
          <View key={c.label} style={styles.countCol}>
            <View style={styles.countLabelRow}>
              <T v="caption" color="secondary" numberOfLines={1}>
                {c.label}
              </T>
            </View>
            <View style={styles.countValueRow}>
              <T v="amount" color={c.tone ?? 'primary'} numeric numberOfLines={1}>
                {c.value.toLocaleString('en-IN')}
              </T>
              <T v="caption" color={c.tone ?? 'secondary'} numberOfLines={1}>
                {s.units}
              </T>
            </View>
          </View>
        ))}
      </View>
    </Card>
  );
};

/**
 * One `On racks` line, shared by `14 — Item detail` and `16 — Found`: the
 * rack code over its on-hand count, the fill gauge with its word and the
 * reserved / incoming tags, then the available count and the chevron.
 */
export const RackLocationCard = ({
  line,
  onPress,
}: {
  line: RackLine;
  onPress: () => void;
}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const tone = qtyTone(line.available, line.onHand);
  return (
    <Card onPress={onPress} chevron={false}>
      <View style={styles.row}>
        <View style={styles.main}>
          <T v="h3" numberOfLines={1}>
            {line.code}
          </T>
          <View style={styles.captionRow}>
            <T v="caption" color="secondary" numberOfLines={1}>
              {s.onHand(line.onHand)}
            </T>
          </View>
          <View style={styles.tagRow}>
            <FillBar level={line.level} showWord />
            {line.reserved > 0 ? <Pill text={s.reservedLabel} tone="warn" /> : null}
            {line.incoming > 0 ? <Pill text={s.incomingLabel} tone="in" /> : null}
          </View>
        </View>
        <View style={styles.trail}>
          <View style={styles.valueUnit}>
            <T v="amount" color={tone} numeric numberOfLines={1}>
              {line.available.toLocaleString('en-IN')}
            </T>
            <T v="caption" color={tone} numberOfLines={1}>
              {s.availableWord}
            </T>
          </View>
          <Icon name="chevron-right" size={20} color={color.n600} />
        </View>
      </View>
    </Card>
  );
};

/**
 * One history row of `18 — List`.
 *
 * Round 3 #13 anatomy: the title takes the full width (two lines allowed),
 * the meta line carries "actor, time" with the rack as a small RackTag, the
 * type Pill keeps its own tag row, and the trailing is the signed numeral
 * plus its unit only — the rack pill no longer crowds the right edge, so
 * nothing clips and titles no longer truncate at ~14 chars.
 */
export const MoveRowCard = ({
  title,
  caption,
  direction,
  tone,
  rack,
  qty,
  onPress,
}: {
  title: string;
  caption: string;
  direction: string;
  tone: PillTone;
  /**
   * `18 — List` shows the rack in the meta line; `14 — Item
   * detail` has no rack there because the title already carries it. Omit it
   * for the item's own history rows.
   */
  rack?: string;
  /** Signed quantity (`+50` / `−50`) for the trailing numeral. */
  qty?: string;
  onPress: () => void;
}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <Card onPress={onPress} chevron={false}>
      <View style={styles.row}>
        <View style={styles.main}>
          <T v="h3" numberOfLines={2}>
            {title}
          </T>
          <View style={styles.metaRow}>
            <T v="caption" color="secondary" numberOfLines={1} style={styles.metaText}>
              {caption}
            </T>
            {rack ? <RackTag code={rack} picker={false} /> : null}
          </View>
          <View style={styles.tagRow}>
            <Pill text={direction} tone={tone} />
          </View>
        </View>
        <View style={styles.trail}>
          {qty ? (
            <View style={styles.valueUnit}>
              <T v="amount" numeric numberOfLines={1}>
                {qty}
              </T>
              <T v="caption" color="secondary" numberOfLines={1}>
                {s.units}
              </T>
            </View>
          ) : null}
          <Icon name="chevron-right" size={20} color={color.n600} />
        </View>
      </View>
    </Card>
  );
};

/**
 * One arriving sheet of `16 — Arriving`: the sheet number over its actor and
 * unit count, the two direction tags below, and the destination rack code.
 */
export const ArrivingCard = ({
  number,
  caption,
  rack,
  onPress,
}: {
  number: string;
  caption: string;
  rack: string;
  onPress: () => void;
}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <Card onPress={onPress} chevron={false}>
      <View style={styles.row}>
        <View style={styles.main}>
          <T v="h3" numberOfLines={1}>
            {number}
          </T>
          <View style={styles.captionRow}>
            <T v="caption" color="secondary" numberOfLines={1}>
              {caption}
            </T>
          </View>
          <View style={styles.tagRow}>
            <Pill text={s.filterIn} tone="in" />
            <Pill text={s.inProgress} tone="in" />
          </View>
        </View>
        <View style={styles.trail}>
          <RackTag code={rack} />
          <Icon name="chevron-right" size={20} color={color.n600} />
        </View>
      </View>
    </Card>
  );
};

/**
 * The loading card of `13 — Loading`: the same card box with a 48 square on
 * the left, three sunken blocks in the text column and one on the right, so
 * the list does not jump when the rows arrive.
 */
export const SkuSkeletonCard = () => {
  const styles = useThemedStyles(makeStyles);
  return (
    <Card>
      <View style={styles.row}>
        <Skeleton h={48} w={48} />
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

const makeStyles = (_color: Colors) => ({
  row: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.x3,
    minWidth: 0,
  },
  main: {flex: 1, minWidth: 0},
  /** The caption sits on its own fixed 18 row so the gauges line up. */
  captionRow: {height: slots.statLabel, justifyContent: 'center' as const},
  /**
   * History meta line (round 3 #13): "actor, time" with the rack tag inline.
   * The caption flexes; the tag keeps its size, so the Pill never crowds
   * the trailing numeral.
   */
  metaRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.x2,
    minHeight: slots.statLabel,
  },
  metaText: {flex: 1, minWidth: 0},
  tagRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    flexWrap: 'wrap' as const,
    gap: space.x2,
    minHeight: slots.tagRow,
    marginTop: slots.tagGapAbove,
  },
  /** Trailing group: the numeral and its word on one baseline, chevron 8 to
   *  the right — the frames' `data-trail` block. */
  trail: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'flex-end' as const,
    gap: space.x2,
    flexShrink: 0,
  },
  valueUnit: {flexDirection: 'row' as const, alignItems: 'baseline' as const, gap: 6},
  countRow: {flexDirection: 'row' as const, alignItems: 'flex-start' as const, gap: space.x3},
  countCol: {flex: 1, gap: space.x1, minWidth: 0},
  countLabelRow: {height: slots.summaryLabel, justifyContent: 'center' as const},
  countValueRow: {
    height: slots.summaryValue,
    flexDirection: 'row' as const,
    alignItems: 'baseline' as const,
    gap: 6,
  },
  skeletonCol: {flex: 1, gap: layout.scanRowGap, minWidth: 0},
});
