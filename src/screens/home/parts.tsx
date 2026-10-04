import React from 'react';
import {Pressable, View} from 'react-native';

import type {IconName} from '../../ui/Icon';
import {Icon} from '../../ui/Icon';
import {Card, Pill, Stack, Tile} from '../../ui/primitives';
import {useTheme, useThemedStyles, type Colors} from '../../theme';
import {space, type PillTone} from '../../theme/tokens';
import {T} from '../../ui/T';
import {pressedStyle, rippleFor} from '../../platform';
import {useLayout} from '../../ui/responsive';
import {homeStrings as s} from './strings';

/**
 * HOME — the cards the `7 — *` frames draw between the header and the Today
 * row. Each is ONE card with hairline-separated rows, never a stack of
 * one-row cards.
 */

/** One "Needs attention" row. */
export type Attention = {
  key: string;
  icon: IconName;
  title: string;
  caption: string;
  count: number;
  tone: 'red' | 'amber' | 'blue';
  go: () => void;
};

/**
 * The quick actions: 88 px cards, In blue / Out red, as drawn.
 *
 * Two-up from 360 up — `7 — Manager` gives each tile an equal share of the
 * 320-wide body. At 320 there is no frame to copy, so the budget rule applies:
 * two tiles would leave 47 px for a 16 pt label between the 36 px disc and the
 * card's own padding, which is where `7, Home, 130 %` shows the label
 * truncating to `Stock…`. So at 320 they stack, one per row, and the label is
 * never shortened to fit.
 */
export const HomeTiles = ({
  onStockIn,
  onStockOut,
}: {
  onStockIn: () => void;
  onStockOut: () => void;
}) => {
  const styles = useThemedStyles(makeStyles);
  const {isTiny} = useLayout();
  return (
    <View style={[styles.tileRow, isTiny && styles.tileStacked]}>
      <View style={styles.tileCell}>
        <Tile
          icon="arrow-down-to-line"
          title={s.stockIn}
          tone="blue"
          onPress={onStockIn}
        />
      </View>
      <View style={styles.tileCell}>
        <Tile
          icon="arrow-up-from-line"
          title={s.stockOut}
          tone="red"
          onPress={onStockOut}
        />
      </View>
    </View>
  );
};

const AttentionRow = ({
  row,
  first,
  go,
}: {
  row: Attention;
  first: boolean;
  go: () => void;
}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const tint = color.tint[row.tone];
  const glyph = row.tone === 'red' ? color.statusText.red : color.statusText[row.tone];
  return (
    <View>
      {first ? null : <View style={styles.hairline} />}
      <Pressable
        onPress={go}
        accessibilityRole="button"
        accessibilityLabel={row.title}
        android_ripple={rippleFor('row', color.divider)}
        style={state => [styles.row, pressedStyle('row')(state)]}>
        <View style={[styles.disc, {backgroundColor: tint}]}>
          <Icon name={row.icon} size={20} color={glyph} />
        </View>
        <View style={styles.rowText}>
          <T v="h3" numberOfLines={1}>
            {row.title}
          </T>
          <T v="caption" color="secondary" numberOfLines={1}>
            {row.caption}
          </T>
        </View>
        <View style={styles.rowSide}>
          <T v="h3" numberOfLines={1}>
            {String(row.count)}
          </T>
          <Icon name="chevron-right" size={20} color={color.n600} />
        </View>
      </Pressable>
    </View>
  );
};

/**
 * Needs attention — one card, hairline between rows. Renders nothing when
 * there is nothing to attend to: the frame never draws it empty.
 */
export const AttentionCard = ({
  rows,
  go,
}: {
  rows: Attention[];
  go: (row: Attention) => void;
}) => {
  if (rows.length === 0) {
    return null;
  }
  return (
    <Card gapless>
      {rows.map((row, i) => (
        <AttentionRow key={row.key} row={row} first={i === 0} go={() => go(row)} />
      ))}
    </Card>
  );
};

/** Recent sheets — the Sheets board's list-card anatomy, without the tap row. */
export const RecentSheetCard = ({
  number,
  caption,
  units,
  tags,
  go,
}: {
  number: string;
  caption: string;
  units: string;
  tags: Array<{text: string; tone: PillTone}>;
  go: () => void;
}) => {
  const styles = useThemedStyles(makeStyles);
  return (
    <Card gapless onPress={go}>
      <View style={styles.recentRow}>
        <View style={styles.rowText}>
          {/* Round 3 #12: the numeral sits on the title line, not stacked
              on a row of its own. */}
          <View style={styles.titleLine}>
            <T v="h3" numberOfLines={1} style={styles.title}>
              {number}
            </T>
            <View style={styles.valueUnit}>
              <T v="amount" numeric numberOfLines={1}>
                {units}
              </T>
              <T v="caption" color="secondary" numberOfLines={1}>
                {s.units}
              </T>
            </View>
          </View>
          <T v="caption" color="secondary" numberOfLines={1}>
            {caption}
          </T>
          <Stack gap="x2" direction="row" style={styles.tagRow}>
            {tags.map(t => (
              <Pill key={t.text} text={t.text} tone={t.tone} />
            ))}
          </Stack>
        </View>
      </View>
    </Card>
  );
};

const makeStyles = (color: Colors) => ({
  tileRow: {flexDirection: 'row' as const, gap: 10},
  /** 320: one tile per row, so the label keeps its full width. */
  tileStacked: {flexDirection: 'column' as const},
  tileCell: {flex: 1, minWidth: 0},
  hairline: {height: 1, backgroundColor: color.divider},
  /** Row: 12 vertical inside the card, 12 icon-to-text, as the frames draw. */
  row: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.x3,
    paddingVertical: space.x3,
  },
  /** 20 px glyph in a 36 px tinted circle. */
  disc: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    flexShrink: 0,
  },
  rowText: {flex: 1, minWidth: 0},
  rowSide: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.x2,
    flexShrink: 0,
  },
  /**
   * Recent sheet row (round 3 #12): no outer padding — the Card owns the
   * inset — with the numeral on the title line instead of stacked.
   */
  recentRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.x3,
  },
  /** Sheet number and numeral share the title line (round 3 #12). */
  titleLine: {flexDirection: 'row' as const, alignItems: 'baseline' as const, gap: space.x2},
  title: {flex: 1, minWidth: 0},
  valueUnit: {flexDirection: 'row' as const, alignItems: 'baseline' as const, gap: 6},
  tagRow: {paddingTop: space.x1, flexWrap: 'wrap' as const},
});