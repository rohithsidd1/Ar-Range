import React from 'react';
import {View} from 'react-native';

import {useThemedStyles, type Colors} from '../../theme';
import {layout, slots, space, type PillTone, type TextTone} from '../../theme/tokens';
import {
  Card,
  FillBar,
  PhotoFrame,
  Pill,
  RackTag,
  Skeleton,
} from '../../ui/primitives';
import {T} from '../../ui/T';
import {useStrings} from '../../i18n/useStrings';
import type {Rack} from '../../store/types';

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
 * incoming tag, then the on-hand count. When the item is linked to racks,
 * their codes travel as a RackTag row under the barcode.
 */
export const SkuListCard = ({
  name,
  barcode,
  onHand,
  incoming,
  racks,
  leading,
  onPress,
}: {
  name: string;
  barcode: string;
  onHand: number;
  incoming: number;
  racks?: Rack[];
  leading?: React.ReactNode;
  onPress: () => void;
}) => {
  const t = useStrings();
  const styles = useThemedStyles(makeStyles);
  const tone = qtyTone(onHand, onHand);
  return (
    <Card onPress={onPress}>
      <View style={styles.row}>
        {leading ?? <PhotoFrame size={48} icon="package" />}
        {/* What the item IS on the left, what it HOLDS on the right — the shape
            the sheets card settled on. The incoming pill is a fact about the
            item, so it crosses to the right under the count. */}
        <View style={styles.main}>
          <T v="h3" numberOfLines={2}>
            {name}
          </T>
          <View style={styles.captionRow}>
             <T v="caption" color="secondary" numberOfLines={2}>
              {barcode}
            </T>
          </View>
          {racks && racks.length > 0 ? (
            <View style={styles.rackRow}>
              {racks.map(r => (
                <RackTag key={r.id} code={r.code} />
              ))}
            </View>
          ) : null}
        </View>
        <View style={styles.side}>
          <View style={styles.valueUnit}>
             <T v="amount" color={tone} numeric numberOfLines={2}>
              {onHand.toLocaleString('en-IN')}
            </T>
             <T v="caption" color={tone} numberOfLines={2}>
               {t('invOnHandWord')}
            </T>
          </View>
          {incoming > 0 ? (
            <View style={styles.tagRow}>
               <Pill text={t('invFilterIncoming')} tone="in" />
            </View>
          ) : null}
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
  const t = useStrings();
  const styles = useThemedStyles(makeStyles);
  return (
    <Card gapless>
      <View style={styles.countRow}>
        {columns.map(c => (
          <View key={c.label} style={styles.countCol}>
            <View style={styles.countLabelRow}>
               <T v="caption" color="secondary" numberOfLines={2}>
                {c.label}
              </T>
            </View>
            <View style={styles.countValueRow}>
               <T v="amount" color={c.tone ?? 'primary'} numeric numberOfLines={2}>
                {c.value.toLocaleString('en-IN')}
              </T>
               <T v="caption" color={c.tone ?? 'secondary'} numberOfLines={2}>
                 {t('units')}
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
 * reserved / incoming tags, then the available count.
 */
export const RackLocationCard = ({
  line,
  onPress,
}: {
  line: RackLine;
  onPress: () => void;
}) => {
  const t = useStrings();
  const styles = useThemedStyles(makeStyles);
  const tone = qtyTone(line.available, line.onHand);
  return (
    <Card onPress={onPress}>
      <View style={styles.row}>
        {/* The gauge stays left under the caption: it measures the whole rack,
            so it keeps the width it needs to read as a bar. The reserved and
            incoming pills are facts about it, so they go right, under the
            count. */}
        <View style={styles.main}>
           <T v="h3" numberOfLines={2}>
            {line.code}
          </T>
          <View style={styles.captionRow}>
             <T v="caption" color="secondary" numberOfLines={2}>
               {t('invOnHandFmt', {n: line.onHand.toLocaleString('en-IN')})}
            </T>
          </View>
          <View style={styles.gaugeRow}>
            <FillBar level={line.level} showWord />
          </View>
        </View>
        <View style={styles.side}>
          <View style={styles.valueUnit}>
             <T v="amount" color={tone} numeric numberOfLines={2}>
              {line.available.toLocaleString('en-IN')}
            </T>
             <T v="caption" color={tone} numberOfLines={2}>
               {t('invAvailableWord')}
            </T>
          </View>
          {line.reserved > 0 || line.incoming > 0 ? (
            <View style={styles.tagRow}>
               {line.reserved > 0 ? <Pill text={t('invReservedLabel')} tone="warn" /> : null}
               {line.incoming > 0 ? <Pill text={t('invIncomingLabel')} tone="in" /> : null}
            </View>
          ) : null}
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
  const t = useStrings();
  const styles = useThemedStyles(makeStyles);
  return (
    <Card onPress={onPress}>
      <View style={styles.row}>
        <View style={styles.main}>
          <T v="h3" numberOfLines={2}>
            {title}
          </T>
          {/* The rack code LEADS the meta line, so the row starts at the card's
              own left padding like every other row in it. It used to follow the
              caption, and `metaText` is `flex: 1` — so the caption took the whole
              width and pushed the code to the far end of the left column, where
              it floated in the middle of the card with the count beside it. */}
          <View style={styles.metaRow}>
            {rack ? <RackTag code={rack} picker={false} /> : null}
             <T v="caption" color="secondary" numberOfLines={2} style={styles.metaText}>
              {caption}
            </T>
          </View>
        </View>
        {/*
          The right column is never empty now: the direction pill is here whether
          or not there is a quantity, where before a row with no `qty` rendered an
          empty `trail` and the card was all left.
        */}
        <View style={styles.side}>
          {qty ? (
            <View style={styles.valueUnit}>
               <T v="amount" numeric numberOfLines={2}>
                {qty}
              </T>
               <T v="caption" color="secondary" numberOfLines={2}>
                 {t('units')}
              </T>
            </View>
          ) : null}
          <View style={styles.tagRow}>
            <Pill text={direction} tone={tone} />
          </View>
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
  const t = useStrings();
  const styles = useThemedStyles(makeStyles);
  return (
    <Card onPress={onPress}>
      <View style={styles.row}>
        <View style={styles.main}>
           <T v="h3" numberOfLines={2}>
            {number}
          </T>
          <View style={styles.captionRow}>
             <T v="caption" color="secondary" numberOfLines={2}>
              {caption}
            </T>
          </View>
        </View>
        {/* No count here, so the destination rack takes the right column's top
            slot and the two direction tags sit under it. */}
        <View style={styles.side}>
          {/* Wrapped, because `rackPill` sets `alignSelf: 'flex-start'` — left in
              a right-aligned column, which would put the rack back on the left
              edge of the card while everything else on that side moved right. */}
          <View>
            <RackTag code={rack} picker={false} />
          </View>
          <View style={styles.tagRow}>
             <Pill text={t('invFilterIn')} tone="in" />
             <Pill text={t('invInProgress')} tone="in" />
          </View>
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
    alignItems: 'flex-start' as const,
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
  /** Linked rack codes, wrapped under the barcode in the text column. */
  rackRow: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    alignItems: 'center' as const,
    gap: space.x2,
    minHeight: slots.tagRow,
  },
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
  /** RIGHT column: the value, then the tags under it, both on the card's edge. */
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
  /** Trailing group: the numeral and its word on one baseline, 8 to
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
  countLabelRow: {minHeight: slots.summaryLabel, justifyContent: 'center' as const},
  countValueRow: {
    minHeight: slots.summaryValue,
    flexDirection: 'row' as const,
    alignItems: 'baseline' as const,
    gap: 6,
  },
  skeletonCol: {flex: 1, gap: layout.scanRowGap, minWidth: 0},
});
